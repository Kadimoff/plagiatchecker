from dataclasses import dataclass
import hmac
from typing import Annotated

import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import Settings, get_settings

bearer = HTTPBearer(auto_error=False)


@dataclass
class CurrentUser:
    user_id: str
    email: str | None
    is_admin: bool
    claims: dict


def _local_user(settings: Settings) -> CurrentUser:
    is_development = settings.environment.strip().lower() in {"development", "dev", "local", "test"}
    return CurrentUser(
        user_id="local-dev-user" if is_development else "public-user",
        email="local@example.com" if is_development else None,
        is_admin=is_development,
        claims={},
    )


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> CurrentUser:
    if not settings.auth_required:
        return _local_user(settings)

    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is required.",
        )
    if not settings.jwt_secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="JWT_SECRET is not configured.",
        )

    try:
        claims = jwt.decode(
            credentials.credentials,
            settings.jwt_secret,
            algorithms=["HS256"],
            options={"verify_aud": False},
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authentication token.") from exc

    email = claims.get("email")
    user_id = claims.get("sub")
    app_metadata = claims.get("app_metadata") or {}
    role = str(app_metadata.get("role") or claims.get("role") or "").lower()
    is_admin = role == "admin" or (email or "").lower() in settings.admin_email_set

    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token is missing a subject.")

    return CurrentUser(user_id=user_id, email=email, is_admin=is_admin, claims=claims)


def require_admin(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    settings: Annotated[Settings, Depends(get_settings)],
    x_admin_key: Annotated[str | None, Header(alias="X-Admin-Key")] = None,
) -> CurrentUser:
    if user.is_admin:
        return user
    if not settings.admin_api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Admin API key is not configured.",
        )
    if x_admin_key and hmac.compare_digest(x_admin_key, settings.admin_api_key):
        return CurrentUser(user_id=user.user_id, email=user.email, is_admin=True, claims=user.claims)
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access is required.")
