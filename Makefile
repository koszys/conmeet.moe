SHELL := /usr/bin/env bash
.DEFAULT_GOAL := help

GCP_PROJECT_ID ?= $(shell gcloud config get-value project 2>/dev/null)
GCP_REGION ?= us-east1
AR_REPO ?= us-east1-docker.pkg.dev/$(GCP_PROJECT_ID)/conmeet
NEXT_PUBLIC_API_URL ?= https://api.conmeet.moe

.PHONY: help dev dev-maint stop check deploy-backend deploy-frontend deploy site-off site-on maint-on maint-off

help: ## Show available commands
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}'

dev: ## Start Postgres/Redis, migrate DB, and run backend + frontend locally
	docker compose up -d postgres redis
	@echo "Waiting for Postgres to be healthy..."
	@until [ "$$(docker inspect -f '{{.State.Health.Status}}' conmeet-postgres 2>/dev/null)" = "healthy" ]; do sleep 1; done
	cd backend && uv run python manage.py migrate
	@trap 'kill 0' INT TERM EXIT; \
		(cd backend && uv run python manage.py runserver 0.0.0.0:8000) & \
		(npm run dev) & \
		wait

dev-maint: ## Run local dev with MAINTENANCE_MODE=true
	MAINTENANCE_MODE=true $(MAKE) dev

stop: ## Stop local Docker services
	docker compose down

check: ## Run all frontend & backend linters, typechecks, and tests
	npm run lint
	npx --workspace frontend next typegen
	npm run typecheck
	npx prettier --check "frontend/src/**/*.{ts,tsx,css}"
	cd backend && uv run pytest

deploy-backend: ## Build, migrate, and deploy conmeet-api to Cloud Run
	@test -n "$(GCP_PROJECT_ID)" || (echo "Set GCP_PROJECT_ID or run 'gcloud config set project <id>'" && exit 1)
	gcloud builds submit ./backend \
		--tag $(AR_REPO)/backend:latest
	gcloud run jobs update conmeet-migrate \
		--image $(AR_REPO)/backend:latest \
		--region $(GCP_REGION)
	gcloud run jobs execute conmeet-migrate --region $(GCP_REGION) --wait
	gcloud run deploy conmeet-api \
		--image $(AR_REPO)/backend:latest \
		--region $(GCP_REGION) \
		--platform managed \
		--allow-unauthenticated \
		--port 8080 \
		--memory 512Mi \
		--cpu 1 \
		--min-instances 0 \
		--max-instances 5

deploy-frontend: ## Build (via Cloud Build) and deploy conmeet-web to Cloud Run
	@test -n "$(GCP_PROJECT_ID)" || (echo "Set GCP_PROJECT_ID or run 'gcloud config set project <id>'" && exit 1)
	gcloud builds submit ./frontend \
		--config frontend/cloudbuild.yaml \
		--substitutions _IMAGE=$(AR_REPO)/frontend:latest,_NEXT_PUBLIC_API_URL=$(NEXT_PUBLIC_API_URL)
	gcloud run deploy conmeet-web \
		--image $(AR_REPO)/frontend:latest \
		--region $(GCP_REGION) \
		--platform managed \
		--allow-unauthenticated \
		--port 8080 \
		--memory 512Mi \
		--cpu 1 \
		--min-instances 0 \
		--max-instances 5

deploy: deploy-backend deploy-frontend ## Deploy both backend and frontend to Cloud Run

site-off: ## Immediately block all public traffic to Cloud Run ($0 compute)
	gcloud run services update conmeet-web --ingress=internal --region $(GCP_REGION)
	gcloud run services update conmeet-api --ingress=internal --region $(GCP_REGION)

site-on: ## Restore public traffic to Cloud Run
	gcloud run services update conmeet-web --ingress=all --region $(GCP_REGION)
	gcloud run services update conmeet-api --ingress=all --region $(GCP_REGION)

maint-on: ## Enable app-level MAINTENANCE_MODE (keeps /admin/ and /api/v1/health/ up)
	gcloud run services update conmeet-web --update-env-vars MAINTENANCE_MODE=true --region $(GCP_REGION)
	gcloud run services update conmeet-api --update-env-vars MAINTENANCE_MODE=true --region $(GCP_REGION)

maint-off: ## Disable app-level MAINTENANCE_MODE
	gcloud run services update conmeet-web --update-env-vars MAINTENANCE_MODE=false --region $(GCP_REGION)
	gcloud run services update conmeet-api --update-env-vars MAINTENANCE_MODE=false --region $(GCP_REGION)
