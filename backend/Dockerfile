FROM ghcr.io/astral-sh/uv:python3.14-bookworm-slim AS builder

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY . .
RUN uv sync --frozen --no-dev

# Collect static files for WhiteNoise manifest at build time
RUN DEBUG=false \
    DJANGO_SECRET_KEY=build-placeholder \
    DATABASE_URL=postgres://user:pass@localhost:5432/db \
    .venv/bin/python manage.py collectstatic --noinput

FROM python:3.14-slim-bookworm AS runtime

WORKDIR /app
ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PORT=8080

RUN addgroup --system --gid 1001 appgroup && \
    adduser --system --uid 1001 --gid 1001 --no-create-home appuser

COPY --from=builder --chown=appuser:appgroup /app /app

USER appuser

EXPOSE 8080
CMD ["sh", "-c", "gunicorn config.asgi:application -k uvicorn.workers.UvicornWorker --workers 2 --max-requests 1000 --max-requests-jitter 100 --timeout 60 --bind 0.0.0.0:${PORT}"]
