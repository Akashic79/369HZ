# 369HZ Security Model

## Current prototype flow
1. User signs an EIP-712 activation message in MetaMask.
2. A relayer submits `activateWithSig`; the relayer pays the network transaction fee.
3. User signs an EIP-712 action containing the exact target, calldata hash, nonce and deadline.
4. Relayer submits `execute`; the contract verifies signer, allowlisted target, deadline, nonce and remaining quota.
5. The contract decrements quota and executes the target call. The `SponsoredCall` event is the on-chain audit record.

## On-chain controls
- Per-user activation and remaining call quota.
- One-time activation nonce and per-user execution nonce.
- EIP-712 domain binds signatures to chain ID and contract address.
- Expiry checks and low-s ECDSA signature validation.
- Target allowlist.
- Quota/nonce changes revert atomically if the target call fails.
- No native token value is forwarded by the sponsor contract.

## Important distinction: application relayer vs Pharos-native sponsorship
The current implementation is an application-level EOA relayer pattern: the relayer's EOA submits calls to the sponsor contract and pays gas. The called application sees the sponsor contract as `msg.sender`, not the original user.

Pharos has announced protocol-level Sponsored Transactions on testnet, which separate the transaction initiator from the gas payer while preserving the original sender. The exact official signing envelope and submission interface must be verified and implemented before 369HZ claims this native capability. Do not label the current EOA-relayer implementation as protocol-native sponsorship.

## Operational safeguards still required
- Run the relayer as a server-side service; keep its private key in a secret manager.
- Never put sponsor/deployer private keys in browser code, GitHub, logs or chat.
- Use a dedicated testnet-only wallet and fund it only with test PHRS.
- Rate-limit relayer requests, monitor balances, and provide emergency shutdown procedures.
- Test activation replay, execution replay, expired signatures, wrong signer, disallowed targets, quota exhaustion, target reverts and chain mismatch.
- Have the contract independently reviewed before any production use.
