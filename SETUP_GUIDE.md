# ChainTrace Setup Guide

This repository now runs without Docker. The backend starts its blockchain runtime locally and falls back to in-process services where possible.

## Prerequisites

- Node.js 20+
- npm 10+
- PostgreSQL running locally on `127.0.0.1:5432`
- Optional: Redis on `127.0.0.1:6379`
- Optional: MQTT broker on `localhost:1885`

## 1. Install Dependencies

```bash
npm install
```

## 2. Configure Environment

Create or update the backend environment file with local values:

```bash
PG_URL=postgresql://postgres:postgres@127.0.0.1:5432/chaintrace
CLIENT_ORIGIN=http://localhost:5173
APP_BASE_URL=http://localhost:5173
EVM_RPC_URL=http://127.0.0.1:7545
CHAIN_ID=5777
CHAIN_NAME=ganache-local
USE_LOCAL_AUTOMATION=true
```

If you use Redis or MQTT locally, set:

```bash
REDIS_URL=redis://127.0.0.1:6379
MQTT_URL=mqtt://localhost:1885
```

## 3. Start the Backend

```bash
npm run dev --workspace server
```

The backend starts PostgreSQL schema checks, the blockchain engine, and the API server.

## 4. Start the Frontend

```bash
npm run dev --workspace client
```

## 5. Blockchain Notes

- The backend starts a local Ganache instance automatically if one is not already running on `http://localhost:7545`.
- Product registration now writes to PostgreSQL first, then anchors to blockchain when the chain is available.
- If blockchain is unavailable, registration still completes and the product remains in the database.

## 6. Common Commands

```bash
npm run test --workspace server
npm run test --workspace blockchain
npm run build --workspace client
npm run build --workspace server
```

## 7. Troubleshooting

### PostgreSQL connection fails

- Confirm PostgreSQL is running on `127.0.0.1:5432`
- Confirm the database name is `chaintrace`
- Confirm the user/password in `PG_URL` matches your local setup

### Product registration succeeds in DB but not on-chain

- Check the backend console for blockchain startup errors
- Confirm port `7545` is free
- Restart the backend so it can redeploy the contract

### Frontend cannot reach the API

- Confirm the backend is running on `http://localhost:4000`
- Confirm `CLIENT_ORIGIN` and `APP_BASE_URL` use `http://localhost:5173`

