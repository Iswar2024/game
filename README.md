# PredictPool

Scalable multiplayer prediction betting platform built in phased architecture.

## Phase 1: Database Schema (PostgreSQL + Prisma)
- Core tables: `users`, `wallets`, `wallet_transactions`, `prediction_events`, `prediction_options`, `bets`, `event_results`, `leaderboards`.
- Relationship highlights:
  - One user ↔ one wallet.
  - One event ↔ many options and many bets.
  - One event ↔ one result.
  - One user ↔ one leaderboard row.
- Index strategy:
  - Hot lookups on event status/time windows.
  - User bet history retrieval by `(userId, placedAt)`.
  - Ledger scans by `(walletId, createdAt)`.
  - Leaderboard sort indexes for wins/accuracy/profit.

See: `backend/prisma/schema.prisma`.

## Phase 2: Backend APIs (Fastify + JWT)
Implemented endpoints:
- `POST /auth/register`
- `POST /auth/login`
- `GET /events`
- `POST /events/create`
- `POST /bets/place`
- `GET /bets/history`
- `GET /wallet/balance`
- `GET /wallet/transactions`

Auth uses JWT via Fastify plugin and endpoint-level guards.

## Phase 3: Event Lifecycle
Lifecycle states implemented in enum and event routes:
- `event_created`
- `betting_open`
- `betting_closed`
- `result_declared`
- `payout_completed`

Automation:
- Cron-like interval updates state transitions (`src/cron/eventLifecycle.ts`).
- Manual status and result endpoints for operations/admin controls.

## Phase 4: Betting Pool Calculation + Platform Fee
`calculatePayout` performs:
- Total pool calculation.
- Platform fee deduction from basis points.
- Distributable pool split by winner's stake proportion.

Queue worker applies per-bet payout credits.

## Phase 5: Realtime (Socket.io)
Implemented event channels:
- `pool:update`
- `bet:placed`
- `event:status`
- `event:result_declared`

Frontend sample subscribes to real-time pool updates.

## Phase 6: Wallet Ledger System
Ledger-first wallet updates via `WalletLedgerService`:
- `deposit`
- `bet_deduction`
- `payout_credit`
- `withdrawal`
- idempotency support (`idempotencyKey`) to prevent double booking.

## Phase 7: Anti-cheating Protections
Current protections included:
- Global API rate limiting.
- Betting window lock (`betting_open` + `bettingClosesAt`).
- Idempotent ledger writes to prevent duplicate deduction/credit.

Recommended next hardening:
- Add unique bet lock key per `(user,event,nonce)` in Redis.
- Add request signatures for transaction verification.

## Phase 8: Leaderboards
Leaderboard model includes:
- `totalWins`
- `predictionAccuracy`
- `profitEarned`

Endpoint: `GET /leaderboard` sorted by wins, then accuracy, then profit.

## Phase 9: Scalability Architecture
- Redis for caching, locks, and queue backend.
- BullMQ worker for payout distribution.
- Lifecycle automation can be moved from in-process timer to external scheduler.
- Socket broadcasting supports horizontal app scaling when combined with Redis adapter.

## Phase 10: Deployment Architecture
Production topology:
1. Nginx ingress (TLS termination + load balancing).
2. Horizontally scaled API containers (Fastify + Socket.io).
3. Dedicated worker containers for payouts.
4. PostgreSQL primary + read replica.
5. Redis cluster for cache + queue + distributed locks.

Optimization checklist:
- Postgres connection pooling (PgBouncer).
- Read-heavy routes from replicas.
- Partition wallet transactions by month.
- Add observability: OpenTelemetry + Prometheus + centralized logs.

## Local Setup
```bash
# backend
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev

# frontend
cd ../frontend
npm install
npm run dev
```
