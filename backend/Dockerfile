FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

COPY backend/requirements-core.txt ./backend/requirements-core.txt
RUN pip install --no-cache-dir -r backend/requirements-core.txt

COPY backend ./backend
COPY python_service ./python_service
COPY supabase ./supabase

EXPOSE 8000

CMD ["sh", "-c", "python -m backend.migrate && uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
