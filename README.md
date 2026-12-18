# Fog Mode

A risk-aware two-train connection assistant built for **WeMakeDevs × AWS Winter Hacks**.

Fog Mode helps travellers evaluate whether they can make a two-leg rail connection, explains uncertainty introduced by stale telemetry, recommends the next feasible service from a timetable fixture, and supports duplicate-prevented email alerts.

> **Data Transparency:** All simulated rail feeds explicitly identify themselves as `DEMO_SIMULATED` across API responses, alerts, and the user interface.

## Workspace Structure

- `shared/` (`@fog-mode/shared`): Strongly typed API and domain contracts shared by backend and frontend.
- `backend/` (`@fog-mode/backend`): Risk evaluation core (AWS-free), simulated data provider, Lambda handlers, and local dev server.
- `frontend/` (`@fog-mode/frontend`): React, Vite, and TypeScript mobile-first web client.
- `docs/`: Technical documentation ([Architecture](docs/architecture.md), [Risk Model](docs/risk-model.md), [API Contract](docs/api-contract.md), [AWS Deployment](docs/aws-deployment.md)).

## Local Development

Local development does not require AWS credentials.

```bash
npm install
npm run typecheck
npm run test
npm run build
```

Run the local backend (`http://127.0.0.1:3001`) and frontend (`http://localhost:5173`, proxying `/api` to `:3001`) in two terminals:

```bash
npm run dev
npm run dev:frontend
```

## Architecture Overview

- Pure, AWS-free risk engine (`backend/src/core/`) computes transfer slack, stale-telemetry uncertainty bands, and next feasible service recommendations.
- Explicit `FeedProvider` seam defaults to `SimulatedFeedProvider` (`DEMO_SIMULATED`); a skeleton `LiveFeedProvider` adapter exists off-by-default behind `FEED_BACKEND=live` + an injected fetcher.
- Transition-only alert engine with `stateEpoch` optimistic concurrency (save-before-alert) and idempotency keys (`trip:{id}:epoch:{epoch}:{prev}->{curr}`).
- Plug-and-play adapters: in-memory repositories/notifier locally, DynamoDB + SNS + EventBridge in AWS SAM (`template.yaml`).

## Status

Working hackathon build complete with hardened backend workflows:
- Risk engine, next-service lookup, and five preset demo scenarios
- Simulated rail feed with persisted `simulation` state for cold-start rehydration
- Alert idempotency, save-before-alert concurrency ordering, and `409 CONCURRENT_MODIFICATION` handling
- AWS SAM deployment (`DynamoDB`, `SNS`, `EventBridge`, API Gateway HTTP API with throttling and optional `/monitor/run` kill switch)
- React + Vite + TypeScript frontend

See [docs/architecture.md](docs/architecture.md), [docs/api-contract.md](docs/api-contract.md), and [docs/aws-deployment.md](docs/aws-deployment.md) for details and known limitations.
