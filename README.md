# aws-devops-platform

[![CI](https://github.com/keshavk4/aws-devops-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/keshavk4/aws-devops-platform/actions/workflows/ci.yml)
[![Security](https://github.com/keshavk4/aws-devops-platform/actions/workflows/security.yml/badge.svg)](https://github.com/keshavk4/aws-devops-platform/actions/workflows/security.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-22-339933.svg)](https://nodejs.org/)
[![Terraform](https://img.shields.io/badge/terraform-1.17-7B42BC.svg)](https://www.terraform.io/)

Relay is a small URL shortener, and this repository is the platform that runs it: a Node.js/TypeScript service, a non-root image, Prometheus and Grafana locally, and an AWS account layout (VPC, ECR, Fargate, ALB, WAF, DynamoDB, alarms) described in Terraform. GitHub Actions builds, tests, scans, and can deploy with OIDC. Nothing in CI needs a long-lived AWS key, and every workflow is green before an account is attached.

Keshav Kumar. Built as a working example of how I would run a small service, not as a product.

## Architecture

```mermaid
flowchart LR
  client[Client] --> waf[WAF]
  waf --> alb[Public ALB]
  alb --> tasks[Fargate tasks in private subnets]
  tasks --> ddb[(DynamoDB)]
  tasks --> logs[CloudWatch Logs]
  tasks --> endpoints[VPC endpoints]
  endpoints --> ecr[ECR and S3]
  gha[GitHub Actions] -->|OIDC plan or deploy| aws[IAM roles]
```

The laptop path is smaller, and it does not pretend to be durable:

```mermaid
flowchart LR
  curl[curl] --> app[Relay container]
  app --> prom[Prometheus]
  prom --> graf[Grafana]
```

Tasks have no public IP and no NAT gateway. They reach ECR, S3, CloudWatch Logs, and DynamoDB through VPC endpoints. The ALB is the only public ingress, and a regional WAF is attached to it. Why that shape won is [ADR 0001](docs/adr/0001-private-tasks-no-nat.md).

## What is in the box

| Piece | Where | What a reviewer should notice |
| --- | --- | --- |
| API | `src/` | Health vs readiness, JSON logs, `/metrics`, SSRF checks on the URL you shorten |
| Tests | `test/` | Store, HTTP, and the URL policy, including the IP encodings Node canonicalizes |
| Image | `Dockerfile` | Multi-stage, non-root uid 10001, read-only root in Compose |
| Local stack | `docker-compose.yml` | App, Prometheus, provisioned Grafana dashboard |
| AWS | `terraform/` | Modules, dev and prod, remote state example, least-privilege task role |
| CI | `.github/workflows/` | Lint, test, build, image, Terraform validate, scanners, plan, deploy |

## Quickstart

Node.js 22, Docker, and Docker Compose.

```bash
make install
make test
make up
```

```bash
curl -s localhost:8080/healthz
curl -s localhost:8080/readyz

curl -s -X POST localhost:8080/v1/links \
  -H 'content-type: application/json' \
  -d '{"url":"https://github.com/keshavk4"}'
```

The response includes a `shortUrl`. `GET` that path and you should see `302` to GitHub. `GET /v1/links/<code>` shows the click count. Grafana is at <http://localhost:3000> (`admin` / `admin`, local only) with the Relay dashboard already provisioned. Prometheus is at <http://localhost:9090>.

```bash
make down
```

Compose runs `STORE=memory`. Restarting the app drops links. That is intentional and called out in [ADR 0002](docs/adr/0002-dynamodb-for-links.md). Production tasks set `STORE=dynamodb`.

## API

| Method | Path | Behavior |
| --- | --- | --- |
| `POST` | `/v1/links` | Body `{"url","expiresInSeconds"?}`. Returns `201` and the short URL. |
| `GET` | `/v1/links/:code` | Metadata. `404` missing, `410` expired. Does not count a click. |
| `DELETE` | `/v1/links/:code` | `204` or `404`. |
| `GET` | `/r/:code` | `302` to the target, or `404` / `410`. |
| `GET` | `/healthz` | Process is up. |
| `GET` | `/readyz` | Store answered. `503` when it did not. |
| `GET` | `/metrics` | Prometheus text. |

`http` and `https` only. Credentials in the URL are rejected. Loopback, link-local (including the instance metadata address), private, CGNAT, and a few well-known rebinding suffixes are rejected. Node's URL parser canonicalizes decimal, hex, and octal IPv4 before that check. DNS rebinding through an ordinary public name is not solved here; it is listed under what I would do next.

Errors are `{"error":{"code","message"}}`. `x-request-id` is accepted when it is a short token and always returned. Logs are JSON on stdout. Health checks are not logged at info. The destination URL is not logged.

## Repository layout

```text
src/                     API, store, URL policy
test/                    node:test
monitoring/              Prometheus scrape and Grafana provisioning
terraform/modules/       vpc, endpoints, alb, waf, ecr, ecs, dynamodb, iam, alarms, kms, github OIDC
terraform/envs/dev       dev root module
terraform/envs/prod      prod root module
terraform/bootstrap      state bucket, lock table, GitHub OIDC provider
terraform/backend.hcl.example
.github/workflows/       ci, security, terraform plan, deploy
docs/adr/                three decision records
docs/runbook.md          what to do when a target goes unhealthy
```

## Terraform

Dev and prod are separate root modules. They share modules and differ by CIDR, task size, capacity, and whether ECR can be force-deleted. Both target `ap-south-1`.

Remote state is S3 plus a DynamoDB lock, with Terraform's native S3 lockfile turned on as a second guard. Bootstrap creates the bucket, the lock table, and the account's GitHub OIDC provider. It uses local state on purpose: it is the stack that creates the remote backend. Apply order, once you have an account:

```bash
cd terraform/bootstrap
cp terraform.tfvars.example terraform.tfvars   # set a globally unique bucket name
terraform init
terraform apply

cd ../envs/dev
cp terraform.tfvars.example terraform.tfvars   # certificate ARN, bucket, lock table ARN
cp ../../backend.hcl.example ../../backend.hcl # then point key at env/dev
terraform init -backend-config=../../backend.hcl
terraform plan
```

Prod is the same with `key = "env/prod/terraform.tfstate"`. `terraform validate` does not need this; CI runs `init -backend=false` and validate for bootstrap, dev, and prod.

You need an issued ACM certificate in the same region before apply. The HTTPS listener will not come up without one, and the HTTP listener only redirects. I did not automate DNS validation because this repo does not own a domain.

The task role can touch the links table and, only via DynamoDB, the CMK. The execution role can pull this repository and write this log group. `ecr:GetAuthorizationToken` is `*` because that API does not accept a resource ARN.

After the first apply, push an image before you expect healthy targets. ECR tags are immutable. CI registers later task definition revisions; Terraform ignores `task_definition` and `desired_count` on the service so an apply does not roll a deploy back.

Deletion protection is on for the ALB, the links table, and the lock table. Turning it off is a deliberate edit, not a default.

## CI/CD

| Workflow | When | Without AWS |
| --- | --- | --- |
| [CI](.github/workflows/ci.yml) | pull request and `main` | lints, tests, builds, `docker build`, `terraform fmt -check`, validate |
| [Security](.github/workflows/security.yml) | pull request and `main` | `npm audit`, gitleaks, Trivy image and config, tfsec, checkov |
| [Terraform plan](.github/workflows/terraform-plan.yml) | pull request | skipped until `AWS_PLAN_ROLE_ARN` is set. Never applies |
| [Deploy](.github/workflows/deploy.yml) | push to `main` | skipped until `AWS_DEPLOY_ROLE_ARN` is set. Pushes the git SHA and updates ECS |

No workflow reads `AWS_ACCESS_KEY_ID`. Roles are assumed with GitHub OIDC. Details and the trust policy are [ADR 0003](docs/adr/0003-github-oidc.md).

To turn plan and deploy on, set repository **variables** (these are not secrets; a role ARN is not a credential):

| Variable | Example | Used by |
| --- | --- | --- |
| `AWS_PLAN_ROLE_ARN` | output `github_plan_role_arn` | plan |
| `AWS_DEPLOY_ROLE_ARN` | output `github_deploy_role_arn` | deploy |
| `AWS_REGION` | `ap-south-1` | both |
| `TF_STATE_BUCKET` | bootstrap bucket name | plan |
| `TF_LOCK_TABLE` | `relay-tflock` | plan |
| `TF_LOCK_TABLE_ARN` | bootstrap lock table ARN | plan |
| `ACM_CERTIFICATE_ARN` | issued certificate | plan |
| `PUBLIC_BASE_URL` | `https://links.example.com` | plan |
| `ECR_REPOSITORY` | `relay-dev` | deploy |
| `ECS_CLUSTER` | `relay-dev` | deploy |
| `ECS_SERVICE` | `relay-dev` | deploy |
| `ECS_TASK_DEFINITION` | `relay-dev` | deploy |

`TF_ENVIRONMENT` defaults to `dev`. Plan one environment per role. The dev plan role cannot read prod, and that is the point.

## Observability

Local: Prometheus scrapes `app:8080/metrics` every 15 seconds. Grafana loads the Relay dashboard from `monitoring/grafana`. Useful series are `relay_http_requests_total`, `relay_http_request_duration_seconds`, `relay_redirects_total`, and `relay_links_created_total`.

AWS: the ALB health check is `/readyz`. Container Insights is on. Four alarms publish to an encrypted SNS topic, and an optional email subscription is `alarm_email`. The [runbook](docs/runbook.md) is the response for those alarms.

## Security posture

- Image runs as uid 10001. The runtime stage deletes npm, npx, corepack, and yarn after upgrading OS packages. Compose drops all capabilities, sets `no-new-privileges`, and mounts a read-only root with `/tmp` as tmpfs. The task definition does the same and adds an empty volume at `/tmp`.
- ALB drops invalid header fields, uses TLS 1.2/1.3, redirects port 80, and logs to a locked-down bucket. Access logs are SSE-S3 because that is the only mode ELB supports. The archive bucket uses the CMK.
- WAF managed groups: common rules, known bad inputs, anonymous IPs, plus a per-IP rate limit. WAF logs go to `aws-waf-logs-*`.
- Security groups are explicit rules, not the default allow-all egress Terraform would otherwise leave behind. The default security group in the VPC has no rules.
- State bucket: block public access, versioning, CMK, TLS-only policy, access logging.
- Secrets are not a feature of this service. There is no database password in the task. gitleaks runs in CI.
- Scanners are allowed to fail the build. Two findings are ignored with a reason in `.trivyignore`: the public ALB (it is the product) and SSE-S3 on the ALB log bucket (AWS does not support a CMK there). Checkov skips sit on the resource, next to the same reason.

## Cost

Rough monthly cost in `ap-south-1` if the stack is left up. Prices move; the shape of the bill does not.

| Line | Dev | Why it is there |
| --- | --- | --- |
| Interface endpoints, 3 services x 2 AZs | ~$45 | Replaces a NAT gateway and world egress |
| ALB | ~$18–22 | Plus a small LCU charge at demo traffic |
| WAF web ACL and rules | ~$8–10 | The check I did not want to skip |
| Fargate, 0.25 vCPU / 0.5 GiB, one task | ~$11 | Prod is 0.5 vCPU / 1 GiB and two tasks |
| KMS, logs, DynamoDB on-demand | a few dollars | PITR and 365-day retention are the items that grow |
| S3 gateway, DynamoDB gateway | $0 | |

A dev account left running is on the order of **$90–110 a month**. Prod adds a second task and its own copy of the endpoints and WAF, so budget **about $140** if both exist. The container is the cheap part. Destroy dev when nobody is looking at it. Gateway endpoints are free; do not "save money" by deleting those and opening a NAT instead without re-reading ADR 0001.

## Decisions

- [ADR 0001](docs/adr/0001-private-tasks-no-nat.md) — private tasks, VPC endpoints, no NAT.
- [ADR 0002](docs/adr/0002-dynamodb-for-links.md) — memory locally, DynamoDB in AWS.
- [ADR 0003](docs/adr/0003-github-oidc.md) — OIDC, and plan is not apply.

## What I would do next

- A domain, Route 53 alias, and ACM DNS validation, so `PUBLIC_BASE_URL` is not an example.
- Resolve names and reject answers that point at non-public addresses, knowing DNS rebinding is still a time-of-check problem. The literal and suffix checks are the v1.
- Image signing (cosign) and GitHub Action SHAs pinned, with a comment for the human-readable tag.
- A protected GitHub environment for `terraform apply`, still via OIDC, still not on every push.
- A canary against `/readyz` and one synthetic redirect, paged on the same SNS topic.
- Graviton, after the CI build is multi-arch. The task is `X86_64` today so the image CI produces is the image Fargate runs.
- One interface-endpoint AZ for a personal dev account, if the bill matters more than surviving an AZ failure. Prod stays in two.

## License

[MIT](LICENSE). Copyright 2026 Keshav Kumar.
