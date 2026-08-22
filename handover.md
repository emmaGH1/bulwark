# Handover — Bulwark (BOT Chain Builder Challenge #2)

## What Bulwark is
AI risk-keeper for tokenized RWA: deposit → live AI risk score (real Fed data) → automatic on-chain de-risk on breach → verifiable evidence trail on the explorer. **"AI proposes, code disposes."** Hybrid AI×RWA entry (both tracks).

## Status (this session)
- **Contracts** — DONE. 18/18 Foundry tests green (hysteresis, cooldown, replay/stale guards, bootstrap).
- **Off-chain agent** — DONE. anvil e2e PASS + **testnet loop verified on-chain** + **mainnet loop verified on-chain**.
- **Dashboard** — SCAFFOLD built & running locally on Vite (ready for total UI/website revamp session).
- **Testnet (968)** — DEPLOYED, verified, full loop executed.
- **Mainnet (677)** — DEPLOYED, bootstrapped, full de-risk loop executed and verified on-chain.

## Mainnet deployment (chain 677, explorer https://scan.botchain.ai)
| Contract | Address |
|---|---|
| BUSD (asset) | `0xea106fd7d50964f218b757c2491ee77bf62ef8cc` (Verified) |
| TBOND (risky) | `0xd92eee550f2a2376be21af7619bbcf4ad119bbf0` (Verified) |
| Vault (bVLT) | `0x8be25fb933ee8488e729ec2e8aafa88312f4c2c1` |
| Oracle | `0x994825af420c0891acac2dc6418c84b1497f66c5` |
| Agent/deployer | `0x85c608458052C70755D7b349619743bBdfafd1A5` (AGENT_KEY) |

- Bootstrap tx: https://scan.botchain.ai/tx/0x6d06398e0f52ce4e136b0947ac646cb5ebedb47a41f5829c1be46437e072ebbe
- De-risk tx (proof of loop): https://scan.botchain.ai/tx/0x50dfe16b2d08b96861fed1029fb14995feaac2027baf449d90290b1ac6e27665
- Vault on explorer: https://scan.botchain.ai/address/0x8be25fb933ee8488e729ec2e8aafa88312f4c2c1

## Testnet deployment (chain 968, explorer https://scan.bohr.life)
| Contract | Address |
|---|---|
| BUSD (asset) | `0xa7d8f83520aba0dfaff57a17851e7eaf47359d55` |
| TBOND (risky) | `0x1f6ca430966ca10eb48ca766edeb5542ea190183` |
| Vault (bVLT) | `0x676218f6a111a90c7c2d419be7d1bbfd49780c6d` |
| Oracle | `0x204c3a417dbf94722bf73d42d2ca52106f1be707` |
| Agent/deployer | `0x85c608458052C70755D7b349619743bBdfafd1A5` (AGENT_KEY) |

- De-risk tx (proof of loop): https://scan.bohr.life/tx/0x89d811a449ea5416d3262339bf3a872a02555a7536a6da35cc301288d14755da
- All 4 testnet contracts verified on Blockscout.

## Next steps (in order)
1. **Frontend / Website Revamp Session** — complete overhaul of UI, dashboard, landing sections, wallet interactions, and design.
2. Deploy revamped dashboard to Vercel (public URL).
3. 3-min demo video recording & rehearsal.
4. Final README updates + hackathon submission before 23:59 UTC+8.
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
