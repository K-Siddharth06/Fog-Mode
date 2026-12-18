# Fog Mode Architecture

## Overview

Fog Mode is organized as an npm workspaces monorepo with strict TypeScript contracts shared across the frontend and backend.

```mermaid
flowchart LR
  UI["React + Vite Frontend\n(AWS Amplify)"] -->|HTTP JSON| API["Local HTTP Server / API Gateway"]
  API --> Trips["TripService\n(POST /trips, GET /trips/:id, /simulate)"]
  Trips --> Core["Pure Risk Engine\n(Zero AWS SDK deps)"]
  Trips --> Feed["SimulatedFeedProvider\n(mode: DEMO_SIMULATED)"]
  Trips --> Alert["AlertEngine"]
  EB["Monitor Handler\n(Local / EventBridge)"] --> TripRepo["TripRepository\n(In-Memory / DynamoDB)"]
  EB --> Feed
  EB --> Core
  EB --> Alert
  Alert --> AlertRepo["AlertRepository\n(Idempotent Deduplication)"]
  Alert --> Notif["NotificationAdapter\n(Local Recorder / SNS)"]
```

## Design Boundaries

1. **Shared Contracts (`@fog-mode/shared`):**
   - Single source of truth for `JourneyInput`, `RiskState`, `DataSourceMetadata`, `TripRecord`, `AlertEventRecord`, and HTTP request/response types.

2. **AWS-Independent Risk Core (`backend/src/core/`):**
   - Pure TypeScript functions with zero imports from `@aws-sdk/*` or `aws-lambda` and no `Date.now()` calls.
   - Deterministic evaluation of transfer margin, delay uncertainty from stale feeds, and next feasible service selection.

3. **Explicit Simulated Telemetry & Live Adapter Seam (`backend/src/providers/`):**
   - `SimulatedFeedProvider` supports deterministic per-trip delay/freshness overrides and tags every response `mode: "DEMO_SIMULATED"`.
   - `LiveFeedProvider` (`backend/src/providers/liveFeedProvider.ts`) is an off-by-default skeleton demonstrating how a real telemetry source (such as a GTFS-Realtime `TripUpdates` feed or an Indian Railways live status API) plugs into the `FeedProvider` interface via an injected `fetchDelay(serviceId)` function. It tags responses `mode: "LIVE"` and reuses `STALE_DATA_THRESHOLD_MINUTES` to compute `dataAgeMin` and `isStale`.
   - `createRuntimeContainer` activates `LiveFeedProvider` only when `FEED_BACKEND=live` **and** a `liveFeedFetchDelay` function is supplied; otherwise it fails closed. The shipped demo uses `DEMO_SIMULATED` exclusively.

4. **Repository & Notification Abstractions (`backend/src/repositories/`, `backend/src/providers/`):**
   - `TripRepository`, `AlertRepository`, and `NotificationAdapter` decouple business services from storage and delivery mechanisms.
   - Local development runs cleanly without AWS credentials using in-memory adapters and `localServer.ts`.
   - DynamoDB and SNS adapters can replace the in-memory adapters in later milestones without changing `TripService`, `AlertEngine`, or `MonitorHandler`.

## Alert Deduplication & Idempotency Design

Alert emission is driven strictly by **state transitions** and **idempotency keys**:

- **Meaningful Transitions:**
  - `SAFE -> AT_RISK` (`ESCALATION_TO_AT_RISK`)
  - `AT_RISK -> MISSED` or `SAFE -> MISSED` (`ESCALATION_TO_MISSED`)
  - `AT_RISK -> SAFE` or `MISSED -> SAFE` (`RECOVERY_TO_SAFE`)
  - `MISSED -> AT_RISK` (`RECOVERY_TO_AT_RISK`)
  - Unchanged states (`SAFE -> SAFE`, `AT_RISK -> AT_RISK`, `MISSED -> MISSED`) emit **zero alerts**.
- **Idempotency Key:**
  - Computed from the trip identity, current state epoch, and exact state transition:
    `trip:${tripId}:epoch:${stateEpoch}:${previousState}->${currentState}`
  - Concurrent evaluations observing the same `(tripId, stateEpoch, previousState)` compute the identical `idempotencyKey`.
  - `InMemoryAlertRepository.recordTransitionIfNew(...)` performs a synchronous check-and-insert (no `await` between lookup and write), which guarantees atomicity **only within a single Node.js process**.
  - For multi-process or Lambda deployments, the future DynamoDB adapter **must** use a conditional write (`PutItem` with `ConditionExpression: "attribute_not_exists(idempotencyKey)"`) for distributed deduplication.
  - When `TripRepository` persists the transition, `stateEpoch` increments, preventing repeated monitor ticks from re-triggering while allowing genuine future transitions (e.g., recovery followed by a later escalation) to notify once each.
- **Honest Local Notification Status:**
  - `LocalNotificationAdapter` records alert events with `notificationStatus: "RECORDED_LOCAL"` and explicitly notes that email delivery is not performed locally.

## Known Limitations

- **No authentication or authorization:** API Gateway routes are public for hackathon demonstration; throttling, cooldown caching, and `ENABLE_PUBLIC_MONITOR_RUN=false` reduce abuse and cost but are not authentication.
- **Simulated telemetry only:** All shipped feeds and timetables are `DEMO_SIMULATED` fixtures. `LiveFeedProvider` is a skeleton seam and is not wired to any live provider.
- **In-memory simulation cache with persisted rehydration:** `SimulatedFeedProvider` keeps overrides in an in-process `Map`, now backed by the optional `TripRecord.simulation` field so cold Lambda containers rehydrate overrides from DynamoDB (with `preferPersistedState` kept as a fallback for legacy records).
- **Demo-only timetable fixture:** `DEMO_TIMETABLE` is pinned to `2026-12-17`. `TripService` automatically aligns the timetable by the same offset as rebased presets (`scenarioId`), the relative Indian corridor demo (`FM-268`), or matching `leg2.serviceId` fixtures so backup services (such as `FM-214` and `FM-272`) remain resolvable for today's dates; custom journeys with unknown service IDs still fall back to the unshifted demo timetable.
