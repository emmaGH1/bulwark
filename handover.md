# Handover — Bulwark (BOT Chain Builder Challenge #2)

## What Bulwark is
AI risk-keeper for tokenized RWA: deposit → live AI risk score (real Fed data) → automatic on-chain de-risk on breach → verifiable evidence trail on the explorer. **"AI proposes, code disposes."** Hybrid AI×RWA entry (both tracks).

## Status (this session)
- **Contracts** — DONE. 18/18 Foundry tests green (hysteresis, cooldown, replay/stale guards, bootstrap).
- **Off-chain agent** — DONE. anvil e2e PASS + **testnet loop verified on-chain** (clean bootstrap → de-risk).
- **Dashboard** — SCAFFOLD built (Vite + React + wagmi, both chains). Design pending user inspo discussion.
- **Testnet** — DEPLOYED, full loop run (v2, with bootstrap fix).

## Testnet deployment (chain 968, explorer https://scan.bohr.life)
| Contract | Address |
|---|---|
| BUSD (asset) | `0xa7d8f83520aba0dfaff57a17851e7eaf47359d55` |
| TBOND (risky) | `0x1f6ca430966ca10eb48ca766edeb5542ea190183` |
| Vault (bVLT) | `0x676218f6a111a90c7c2d419be7d1bbfd49780c6d` |
| Oracle | `0x204c3a417dbf94722bf73d42d2ca52106f1be707` |
| Agent/deployer | `0x85c608458052C70755D7b349619743bBdfafd1A5` (AGENT_KEY) |

- De-risk tx (proof of loop): https://scan.bohr.life/tx/0x89d811a449ea5416d3262339bf3a872a02555a7536a6da35cc301288d14755da
- All 4 contracts **verified** on Blockscout (source + ABI public). Verify command: `forge verify-contract --chain 968 --verifier blockscout --verifier-url "https://scan.bohr.life/api/" ...` — reuse for mainnet with `--chain 677` + `https://scan.botchain.ai/api/`.
- Vault on explorer: https://scan.bohr.life/address/0x676218f6a111a90c7c2d419be7d1bbfd49780c6d

## Next steps (next session, in order)
1. **Frontend** — discuss design/inspo with user → `@designer` implements.
2. **Mainnet deploy** (chain 677) + verify on scan.botchain.ai — **HARD checkpoint, end of Day 2**. ⚠️ BLOCKED: mainnet deployer has 0 BOT — fund via bridge.botchain.ai / dex.botchain.ai, or via the 1 BOT gas-support application.
3. Wire dashboard to real addresses + deploy to Vercel (public demo URL).
4. Demo seeding + rehearsals.
5. 3-min demo video.
6. README (addresses + test counts + "try in 60s") + submit **~18:00 UTC+8 Aug 22**.
7. Optional: Slither, blob+IPFS evidence (Pinata), gasless paymaster (MegaFuel or relayer).

## Key decisions & gotchas
- **Hysteresis**: de-risk ≥ 70, re-risk < 50; 24h cooldown (skipped on the first rebalance).
- **Score model**: `score = 0.7*spreadScore + 0.3*yieldScore`, `spreadScore = (BAA10Y-1)/4*100`, `yieldScore = (DGS3MO-0.5)/5*100` (clamped 0–100).
- **Evidence**: SHA-256 `evidenceHash` in the on-chain `RiskDecision` event = permanent anchor. Blob (type-3) + IPFS (Pinata) = archive. Blob payloads expire (~2 weeks); the sha256 is the permanent proof.
- **Seed-shares FIXED**: `BulwarkVault.bootstrap(riskyAmount, assetAmount)` seeds risky + stable + matching shares atomically (one-time), so the "risk-on" initial state is fully backed. Demo seed flow: `bootstrap(700e18, 300e18)` → `agent score 75` → de-risk. Do NOT raw-mint risky into the vault.
- **Deploy timeout**: viem `waitForTransactionReceipt` needs `timeout: 180_000` (testnet RPC is slow) — already patched.
- **Keys**: `PRIVATE_KEY` (deployer `0x11DF…`) and `AGENT_KEY` (agent `0x85c6…`). Deploy script currently uses AGENT_KEY as both — consider separating for the "agent has limited authority" narrative.
- `FRED_API_KEY` is set (live data); demo uses forced scores via `agent score N`.

## Git
Remote: `https://github.com/emmaGH1/bulwark.git` (branch `master`). Commit at every milestone. `.env` is gitignored.
