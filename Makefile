.DEFAULT_GOAL := help

.PHONY: help install lint test build docker-build up down logs tf-fmt tf-validate ci security

help: ## Show available targets
	@awk 'BEGIN {FS = ":.*##"} /^[a-zA-Z0-9_-]+:.*##/ {printf "  %-14s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install Node dependencies from the lockfile
	npm ci

lint: ## Lint TypeScript
	npm run lint

test: ## Run unit tests
	npm test

build: ## Compile TypeScript to dist/
	npm run build

docker-build: ## Build the runtime image
	docker build -t relay:local .

up: ## Start the app, Prometheus, and Grafana
	docker compose up -d --build

down: ## Stop the local stack
	docker compose down

logs: ## Follow app logs
	docker compose logs -f app

tf-fmt: ## Format Terraform
	terraform fmt -recursive terraform

tf-validate: ## Validate Terraform without AWS credentials
	bash scripts/tf-validate.sh

ci: lint test build tf-fmt tf-validate ## Run the same checks as CI, minus the image build

security: ## Run audit, secret scan, and config scan when the tools are installed
	npm audit --audit-level=high
	gitleaks detect --source . --redact
	trivy config --severity HIGH,CRITICAL --exit-code 1 .
