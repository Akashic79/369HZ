# Deploying 369HZ to Pharos Atlantic Testnet

## Before you start
- Create a dedicated MetaMask testnet account. Do not use a wallet that holds real assets.
- Add Pharos Atlantic Testnet to MetaMask (chain ID 688689 / hex 0xa82a1).
- Obtain test PHRS from the official Pharos faucet or official community instructions.
- Never share the seed phrase or private key with anyone, including this project maintainer or ChatGPT.

## Local deployment
1. Install Node.js 18 or newer.
2. Clone the repository and run `npm install`.
3. Copy `.env.example` to `.env`.
4. Export the private key of the dedicated testnet wallet from MetaMask and place it only in the local `.env` file as `DEPLOYER_PRIVATE_KEY`. This is required by the Hardhat deploy script; do not commit the file.
5. Run `npm run compile`, then `npm test`.
6. Run `npm run deploy:atlantic`.
7. Save the printed Sponsor address, DemoAction address and allowlist transaction hash.

## Relayer deployment
1. Set `RELAYER_PRIVATE_KEY` to a dedicated, separately funded testnet wallet key in the server host's secret settings.
2. Set `SPONSOR_CONTRACT_ADDRESS` and `DEMO_ACTION_ADDRESS` to the addresses printed by the deployment.
3. Set `ALLOWED_ORIGIN` to the GitHub Pages origin, without a trailing slash.
4. Install dependencies and run `npm run start:relayer`.
5. Check `GET /health` before connecting the frontend.

The deployer and relayer may be the same wallet for a test demo, but using separate test-only wallets makes roles and spending easier to monitor.

## What must be verified
- Contract deployment and allowlist transaction appear on Pharos Explorer.
- Activation is signed by the user's MetaMask account but submitted by the relayer.
- Demo action is signed by the user but submitted and gas-paid by the relayer.
- User's PHRS balance does not decrease for relayed actions.
- `remainingQuota(user)` decreases after a successful call.
- Replaying the same signed request fails.
- A new signed request after quota reaches zero fails.

## Important
This repository's current relayer is an application-level relayer. It does not yet implement the Pharos protocol-native sponsored transaction envelope. If the contest judges require proof of the native Pharos feature, that integration must be added and independently verified before submission.
