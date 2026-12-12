# 369HZ — Gasless Sponsor

Premium gas sponsorship dashboard for **Pharos Atlantic Testnet**.

> Activate once. Transact gasless.

## Current status

This first commit is the frontend foundation. It provides a premium responsive dashboard, MetaMask connection, account display, and network detection.

**Not implemented yet:** sponsor contract, relayer, signed user-operation flow, quota enforcement, activation transaction, or on-chain proof. The UI intentionally does not claim that gasless sponsorship is already active.

## Network

- Network: Pharos Atlantic Testnet
- Chain ID: 688689 (hex: `0xa82a1`)
- Native gas token: PHRS

Confirm current RPC and explorer endpoints against official Pharos documentation before deployment.

## Run locally

Open `index.html` in a browser, or serve this directory with any static web server.

## Architecture roadmap

1. Deploy a sponsor policy contract with per-user limits, nonce/replay protection, expiry, and pause controls.
2. Implement a relayer service that validates user signatures and policy limits before submitting sponsored transactions.
3. Keep the sponsor private key only in server-side environment secrets. Never place it in frontend code or GitHub.
4. Add on-chain transaction receipts and explorer links to the dashboard.
5. Test quota exhaustion, replay attempts, unauthorized calls, and relayer failure before enabling public use.

## GitHub Pages

Repository Settings → Pages → Deploy from a branch → select `main` and `/ (root)` → Save.

## Security

This is experimental testnet software. Do not use real funds or production private keys. A frontend-only deployment does not provide gas sponsorship; the contract and funded relayer must also be deployed and independently tested.
