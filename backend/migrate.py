from __future__ import annotations

import time
from pathlib import Path

import psycopg

from .config import Settings, get_settings

SCHEMA_PATH = Path(__file__).resolve().parent.parent / "supabase" / "schema.sql"


def run_migrations(settings: Settings | None = None, attempts: int = 12) -> None:
    active_settings = settings or get_settings()
    schema = SCHEMA_PATH.read_text(encoding="utf-8")

    for attempt in range(1, attempts + 1):
        try:
            with psycopg.connect(active_settings.database_url, autocommit=True) as connection:
                connection.execute(schema)
            print("Database schema is ready.", flush=True)
            return
        except psycopg.OperationalError:
            if attempt == attempts:
                raise
            delay = min(attempt * 2, 10)
            print(
                f"Database is not ready (attempt {attempt}/{attempts}); retrying in {delay}s.",
                flush=True,
            )
            time.sleep(delay)


if __name__ == "__main__":
    run_migrations()
