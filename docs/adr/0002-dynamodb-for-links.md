# ADR 0002: DynamoDB in AWS, memory on a laptop

- Status: accepted
- Date: 2026-12-15

## Context

A shortener has one access path: read or write a link by its code. That is a key-value workload. The local demo also has to run with `docker compose up` and no AWS account, because that is how a reviewer will try it.

RDS would add a database in private subnets, a password, backups, and another failure domain for a table with one key. A single in-memory map cannot be the production store: two tasks would not see each other's links, and a deploy would drop them.

## Decision

`LinkStore` is the boundary. Two implementations ship:

- `MemoryStore` is the default. Unit tests and docker compose use it. Data lives in the process.
- `DynamoStore` is what the ECS task runs. The table is on-demand, encrypted with the platform CMK, point-in-time recovery on, TTL enabled, and deletion protection on. The task role can `GetItem`, `PutItem`, `UpdateItem`, and `DeleteItem` on that table only, and can use the CMK only via `kms:ViaService` for DynamoDB.

Reads use consistent reads so a link is redirectable immediately after create. Slug collisions use a conditional put and retry. Expiry is checked on read because DynamoDB TTL can lag.

## Consequences

- Compose is not a durability demo. Say that out loud in a review. Production durability is the table.
- The task role stays small. Readiness probes with `GetItem` on a missing health key, so it does not need `DescribeTable`.
- A second store, if it is ever needed, implements the same interface and does not touch the HTTP layer.
