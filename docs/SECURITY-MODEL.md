# 369HZ Security Model (prototype)

## Flow
1. User signs an EIP-712 activation message in MetaMask.
2. A relayer submits `activateWithSig`; the relayer pays the network transaction fee.
3. User signs an EIP-712 action containing the exact target, calldata hash, nonce and deadline.
4. Relayer submits `execute`; the contract verifies the signer, allowlisted target, deadline, nonce and remaining quota.
5. The contract decrements quota and executes the target call. The emitted `SponsoredCall` event is the on-chain audit record.

## Enforced on-chain
- Per-user activation and remaining call quota.
- One-time activation nonce and per-user execution nonce.
- EIP-712 domain binds signatures to chain ID and contract address.
- Expiry checks and low-s ECDSA signature validation.
- Target allowlist.
- Quota/nonce changes revert atomically if the target call fails.
- No native token value is forwarded by the sponsor contract.

## Important distinction
This implementation is a generic EOA relayer pattern: the relayer pays gas for transactions sent to this contract. It does not, by itself, integrate with a Pharos-native payer registry, protocol-level gas sponsorship hook, ERC-4337 bundler, or any platform-specific sponsor API. Do not claim native payer integration until that integration is implemented and tested against Pharos's current developer documentation.

## Operational safeguards still required
- Run the relayer as a server-side service; keep its private key in a secret manager.
- Never put sponsor/deployer private keys in browser code, GitHub, logs, or chat.
- Use a dedicated testnet-only wallet and fund it only with test PHRS.
- Rate-limit relayer requests, monitor balances, and provide emergency shutdown procedures.
- Test activation replay, execution replay, expired signatures, wrong signer, disallowed targets, quota exhaustion, target reverts and chain mismatch.
- Have the contract independently reviewed before any production use.
