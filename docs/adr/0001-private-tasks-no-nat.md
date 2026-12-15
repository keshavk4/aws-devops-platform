# ADR 0001: Private Fargate tasks, no NAT gateway

- Status: accepted
- Date: 2026-12-15

## Context

Relay is a public URL shortener, so something has to sit on the internet. The tasks themselves only need to pull from ECR, write CloudWatch logs, and talk to DynamoDB. A NAT gateway would give them a default route to the internet and a security group full of `0.0.0.0/0` egress. A NAT gateway also costs about as much as the rest of a small dev stack.

## Decision

The ALB is public, in public subnets, and is the only ingress. Tasks run in private subnets with `assign_public_ip = false`. They reach AWS APIs through:

- interface endpoints for ECR API, ECR Docker, and CloudWatch Logs
- gateway endpoints for S3 (image layers) and DynamoDB

Task security group egress is DNS to the VPC resolver, HTTPS to those prefix lists, and HTTPS to the interface-endpoint security group. There is no NAT gateway. The task role has no reason to call the public internet.

Fargate still receives task credentials from the link-local endpoint `169.254.170.2`, so an STS interface endpoint is not required.

## Consequences

- Interface endpoints are billed per AZ. In two AZs this is the largest line on the dev bill. That is a deliberate trade for a security group that does not allow world egress.
- A task cannot call arbitrary HTTPS. Adding a third-party API later means a NAT gateway, a more specific egress rule, or another endpoint.
- The ALB still accepts internet traffic on 443, and on 80 only to redirect. A regional WAF sits in front of it.
