# Relay runbook

Relay is a URL shortener on ECS Fargate behind an ALB and a regional WAF. Links live in DynamoDB. Logs and alarms go to CloudWatch and one SNS topic. Local Prometheus is for the laptop, not for production.

Region default: `ap-south-1`. Names look like `relay-dev` and `relay-prod`.

## What healthy looks like

- ALB target health is `healthy` on `GET /readyz`.
- `GET /healthz` is liveness and does not touch DynamoDB. `GET /readyz` does.
- The service alarm topic is quiet. Alarm names:
  - `relay-<env>-alb-5xx`
  - `relay-<env>-unhealthy-hosts`
  - `relay-<env>-ecs-cpu`
  - `relay-<env>-ecs-memory`
- Application logs: `/ecs/relay-<env>`. VPC flow logs: `/vpc/relay-<env>/flow`. WAF logs: `aws-waf-logs-relay-<env>`.

A task that fails `/healthz` is replaced by ECS. A task that fails `/readyz` is removed from the target group. Those are different problems.

## First five minutes

1. Confirm which environment. Dev and prod do not share a cluster.
2. Open the unhealthy-host and ALB 5xx alarms. Note the time the alarm started.
3. In the ECS service events, look for a failed deploy, a task that exited, or a circuit-breaker rollback.
4. In `/ecs/relay-<env>`, filter for `level >= 40` (pino warn and error) over the same window.
5. Check target health. A target in `unhealthy` with a DynamoDB timeout is a data-plane problem. A target that never became healthy after a deploy is an image problem.

Do not restart the service until you know which of those it is. A restart hides a bad task definition for one cycle and then brings it back.

## Unhealthy targets

Likely causes, in the order they usually happen:

- The new image does not listen on 8080, or it is the wrong architecture. The task definition is `X86_64`. CI builds amd64.
- `STORE=dynamodb` and the task cannot reach DynamoDB. Flow logs should show traffic to the DynamoDB prefix list. There is no NAT; a missing gateway endpoint or a missing prefix-list egress rule looks like a timeout, not a DNS failure.
- The task role cannot `GetItem` on `relay-<env>-links`, or the CMK denies `kms:ViaService`. Readiness uses `GetItem` on key `__health__`. A missing item is success. AccessDenied is not.
- The ALB security group cannot reach port 8080 on the task security group, or the task group does not allow that ingress.

Rollback: the service has a circuit breaker with rollback enabled. If it already rolled back, stop and read the stopped task's reason before deploying again. If it did not, redeploy the previous image tag. Tags are immutable git SHAs, so the previous SHA is still in ECR unless the lifecycle policy has expired it (the policy keeps 20 images).

## ALB 5xx

`HTTPCode_ELB_5XX_Count` is the load balancer failing, not the application returning 500.

- No healthy targets: see above. The ALB returns 502 or 503.
- WAF is not a 5xx. A blocked request is 403 from WAF. Look in `aws-waf-logs-relay-<env>` before you treat it as an outage.
- A spike of application 500s shows up as target 5xx, not this alarm. Search logs for `unhandled error`. The API does not return stack traces to clients.

## High CPU or memory

The task is 0.25 vCPU and 512 MiB in dev, 0.5 vCPU and 1 GiB in prod. Autoscaling tracks CPU at 60 percent, up to the environment maximum (2 in dev, 4 in prod).

If memory climbs and stays there, suspect a leak or a payload we should have rejected. The body limit is 8 KiB. Check `process_resident_memory_bytes` only exists on the local Prometheus stack; in AWS use `MemoryUtilization` on the service.

If CPU is high and the WAF rate-based rule (2000 requests per 5 minutes per IP) did not trip, the traffic is spread out. Raising `max_capacity` is safe because the store is DynamoDB, not memory.

## A bad image

1. ECS service, deployments tab. If the circuit breaker rolled back, the previous revision is already serving.
2. Otherwise, in ECR, find the previous SHA. Run the deploy workflow with that SHA checked out, or register a task definition that points at it and update the service.
3. CI owns task definition revisions after the first apply. Terraform ignores `task_definition` and `desired_count` on the service so a later apply does not roll the image back.

The first apply can leave the service unhealthy until an image exists at `bootstrap`. Push one image before you expect green targets. After that, only CI should move the service.

## DynamoDB

Conditional check failures on create are slug collisions and are retried inside the process. A stream of `Conditional click update failed for a live link` is a bug, not throttling.

On-demand throttling shows up as `ProvisionedThroughputExceededException` even on a table with no provisioned capacity. That means a hot key. One popular code is one item. There is no extra partition. If a single link is hot, that is the ceiling of this design. Say so, and cache at the edge later. Do not switch the table to provisioned capacity in the middle of an incident.

Point-in-time recovery is on. Restoring is a new table. Cut over by changing `DYNAMODB_TABLE` and deploying. Do not delete the original until you have read from the new one.

## WAF false positive

Managed rule groups in front of the ALB: common rules, known bad inputs, anonymous IPs, plus a per-IP rate limit. Anonymous IP lists block some VPN and hosting ranges. If a real user is blocked, find the rule in the WAF log and exclude that rule label. Do not remove the Web ACL to "make it work."

## Suspected secret in the repo or in a log

1. Rotate anything that might have been real. This repo is not supposed to contain credentials. OIDC roles have no access keys to rotate; if a key was created outside this stack, disable it.
2. The task role is the only application identity. Tighten or replace it if logs show calls it should not make.
3. Application logs must not contain the target URL. They record the route template and a rejection reason. If a log line contains a full destination URL, treat that as a defect and scrub the log group retention only after you have the finding.

## Local reproduction

```bash
make up
curl -s localhost:8080/readyz
curl -s -X POST localhost:8080/v1/links \
  -H 'content-type: application/json' \
  -d '{"url":"https://example.com"}'
```

Compose uses the memory store. It will not reproduce a DynamoDB IAM or endpoint failure. It will reproduce request validation, redirects, and the metrics the Grafana dashboard reads at `http://localhost:3000` (admin / admin, local only).

## Making it worse by accident

- Giving the task a public IP "just to test pulls." The endpoints are the pull path. A public IP plus open egress undoes the network design.
- Setting `desired_count` in Terraform and applying over a scaled service. The service ignores that drift on purpose.
- Disabling deletion protection to iterate faster, then forgetting the state bucket has it too.
