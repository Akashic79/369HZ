# 369HZ — Gasless Sponsor

**Activate once. Transact gasless.**

369HZ is a Pharos Atlantic Testnet prototype for reusable gas sponsorship with per-user on-chain quota enforcement.

## Repository status

This repository now contains the first smart-contract foundation and automated tests. The frontend now includes MetaMask EIP-712 activation and demo-action signing. The relayer still must be deployed and configured, and end-to-end Atlantic transaction evidence is not yet recorded.

## Implemented foundation

- `contracts/GaslessQuotaSponsor.sol`: EIP-712 signed activation and sponsored-call authorization, per-user quota, nonce/replay protection, deadlines, target allowlist and on-chain events.
- `contracts/DemoAction.sol`: allowlisted demo target for recording sponsored actions.
- `app.js` + `config.js`: MetaMask EIP-712 signing flow and public relayer URL configuration (the URL is blank until a relayer host is configured).
- `test/GaslessQuotaSponsor.test.cjs`: tests for activation, successful relayed call, replay, exhausted quota, disallowed target and expired authorization.
- Hardhat deployment configuration for Pharos Atlantic (chain ID 688689).
- `.env.example` and `.gitignore` to keep secrets out of Git.

## Gas sponsorship model

The current contract design uses an **application-level EOA relayer**: the relayer submits the transaction and pays its gas; the contract verifies the user's EIP-712 authorization and enforces quota on-chain. This demonstrates a sponsored user experience, but it is not the same as Pharos protocol-native Sponsored Transactions, where the original initiator and gas payer are distinct at the protocol layer.

Pharos has publicly announced Sponsored Transactions on testnet. The exact developer transaction envelope / RPC signing interface must be confirmed from the current official developer documentation before claiming native protocol integration. 369HZ will keep this distinction explicit until an end-to-end native sponsored transaction is tested and proven.

## Network

- Network: Pharos Atlantic Testnet
- Chain ID: 688689 (`0xa82a1`)
- Native token: PHRS
- RPC default: `https://atlantic.dplabs-internal.com`
- Explorer: `https://atlantic.pharosscan.xyz`

The chain ID is corroborated by current network resource listings. Verify RPC and explorer details against Pharos's current developer documentation before deployment.

## Setup

1. Install Node.js 18+.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Use a **testnet-only** MetaMask account. Export its private key locally into `DEPLOYER_PRIVATE_KEY`; never send it to anyone or commit `.env`.
5. Fund that test wallet with test PHRS.
6. Run `npm run compile`.
7. Run `npm test`.
8. Run `npm run deploy:atlantic`.

Deployment prints the sponsor contract, demo target and allowlist transaction hash. Save those public values for the frontend and submission evidence.

## Security

Never use a mainnet wallet key. Never paste private keys or seed phrases into chat, GitHub, screenshots or logs. The deployer/relayer account pays gas; the user signs typed data and does not pay for the relayed action. This is experimental testnet software and has not been audited.

## Submission evidence checklist

- [ ] Contract deployment transaction and verified source.
- [ ] Allowlist transaction.
- [ ] User activation transaction submitted by relayer.
- [ ] Successful sponsored action transaction (relayer pays gas).
- [ ] On-chain remaining quota decreases.
- [ ] Replay attempt rejected.
- [ ] Expired signature rejected.
- [ ] Disallowed target rejected.
- [ ] Exhausted quota rejected.
- [ ] If using Pharos-native Sponsored Transactions, proof showing original initiator and separate gas payer.
- [ ] Short demo recording and X post, if required by the organizer.

## Relayer API (testnet prototype)

A server-side Express relayer is included at `server/relayer.cjs`:

- `GET /health` — reports network and public contract configuration.
- `POST /api/activate` — submits a user-signed EIP-712 activation.
- `POST /api/execute-demo` — submits a user-signed demo action and returns remaining quota.

Configure the server-only variables in `.env` using `.env.example`, then run `npm run start:relayer`. Deploy this service to a server host; GitHub Pages cannot run the relayer. The relayer private key must remain only in the hosting provider's secret environment. CORS and rate limiting are basic safeguards, not a substitute for production security review.

## Remaining work before a valid submission

- [x] Add browser MetaMask EIP-712 signing UI and relayer API calls.
- [ ] Set `RELAYER_API_URL` in `config.js` after deploying the relayer.
- [ ] Run `npm install`, `npm run compile`, and `npm test` locally.
- [ ] Deploy contracts to Atlantic using a testnet-only wallet.
- [ ] Deploy the relayer to a server host and configure its secrets.
- [ ] Run activation and demo action from a wallet with no PHRS; confirm the relayer pays gas.
- [ ] Record transaction hashes, quota before/after, replay rejection and quota-exhaustion rejection.
- [ ] Verify whether the challenge expects protocol-native Pharos Sponsored Transactions and, if so, implement/test the official transaction envelope before claiming native integration.
