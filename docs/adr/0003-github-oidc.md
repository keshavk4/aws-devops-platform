# ADR 0003: GitHub OIDC, and plan is not apply

- Status: accepted
- Date: 2026-12-15

## Context

Long-lived AWS access keys in GitHub secrets are the usual way a small repo gets compromised. This repository is public. It must also stay green before any AWS account is attached, because the reviewer will open Actions and look at `main`.

## Decision

Bootstrap creates one GitHub OIDC provider per account. Each environment creates two roles that trust it:

- `github-plan` can be assumed from pull requests and from `main`. It can read infrastructure, read the state bucket, and take the DynamoDB lock. It cannot create or change resources.
- `github-deploy` can be assumed only from `refs/heads/main`. It can push to this environment's ECR repository, register a task definition, update this environment's service, and `iam:PassRole` only the execution and task roles, and only to `ecs-tasks.amazonaws.com`.

Terraform apply is not a workflow. A person applies infrastructure after reading the plan. CI deploys images only.

The plan and deploy workflows check `AWS_PLAN_ROLE_ARN` and `AWS_DEPLOY_ROLE_ARN`. When those are unset, the workflows print why they skipped and exit successfully. They never fall back to static keys.

The trust policy pins `repo:keshavk4/aws-devops-platform` as a literal. A variable would hide the repository from a reviewer and from the OIDC policy check.

## Consequences

- Fork pull requests do not receive this repository's OIDC token, which is the GitHub default. The plan role's `pull_request` subject is still limited to this repository.
- `ecr:GetAuthorizationToken` and `ecs:RegisterTaskDefinition` are `Resource: "*"` because those APIs do not support a resource ARN. The rest of each policy is scoped.
- Turning the pipelines on is a checklist in the README, not a secret checked into the tree.
