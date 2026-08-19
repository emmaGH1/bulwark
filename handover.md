# Handover — Bulwark (BOT Chain Builder Challenge #2)

## What Bulwark is
AI risk-keeper for tokenized RWA: deposit → live AI risk score (real Fed data) → automatic on-chain de-risk on breach → verifiable evidence trail on the explorer. **"AI proposes, code disposes."** Hybrid AI×RWA entry (both tracks).

## Status (this session)
- **Contracts** — DONE. 14/14 Foundry tests green (hysteresis, cooldown, replay/stale guards).
- **Off-chain agent** — DONE. anvil e2e PASS + **testnet loop verified on-chain**.
- **Dashboard** — SCAFFOLD built (Vite + React + wagmi, both chains). Design pending user inspo discussion.
- **Testnet** — DEPLOYED, full loop run.

## Testnet deployment (chain 968, explorer https://scan.bohr.life)
| Contract | Address |
|---|---|
| BUSD (asset) | `0xd92eee550f2a2376be21af7619bbcf4ad119bbf0` |
| TBOND (risky) | `0x8be25fb933ee8488e729ec2e8aafa88312f4c2c1` |
| Vault (bVLT) | `0x994825af420c0891acac2dc6418c84b1497f66c5` |
| Oracle | `0x8e4928e4bb9c2213b5b121c9822599223a9e4612` |
| Agent/deployer | `0x85c608458052C70755D7b349619743bBdfafd1A5` (AGENT_KEY) |

- De-risk tx (proof of loop): https://scan.bohr.life/tx/0x7acc5f3374c07ed876cca393d9123b3c854d73d31496504d3472a1955c5587e8
- Vault on explorer: https://scan.bohr.life/address/0x994825af420c0891acac2dc6418c84b1497f66c5

## Next steps (next session, in order)
1. **Frontend** — discuss design/inspo with user → `@designer` implements.
2. **Mainnet deploy** (chain 677) + verify on scan.botchain.ai — **HARD checkpoint, end of Day 2**.
3. Wire dashboard to real addresses + deploy to Vercel (public demo URL).
4. Demo seeding + rehearsals.
5. 3-min demo video.
6. README (addresses + test counts + "try in 60s") + submit **~18:00 UTC+8 Aug 22**.
7. Optional: Slither, blob+IPFS evidence (Pinata), gasless paymaster (MegaFuel or relayer).

## Key decisions & gotchas
- **Hysteresis**: de-risk ≥ 70, re-risk < 50; 24h cooldown (skipped on the first rebalance).
- **Score model**: `score = 0.7*spreadScore + 0.3*yieldScore`, `spreadScore = (BAA10Y-1)/4*100`, `yieldScore = (DGS3MO-0.5)/5*100` (clamped 0–100).
- **Evidence**: SHA-256 `evidenceHash` in the on-chain `RiskDecision` event = permanent anchor. Blob (type-3) + IPFS (Pinata) = archive. Blob payloads expire (~2 weeks); the sha256 is the permanent proof.
- **⚠️ KNOWN ISSUE — fix before mainnet demo**: seeding risky TBOND into the vault *before* any deposit makes `totalAssets > 0` with `totalSupply == 0`, so the first deposit mints ~0 shares. Fix: seed risky **and** shares atomically (bootstrap fn), or run deposit → re-risk → de-risk. On the current testnet the demo deposit got ~0 shares — redo cleanly for mainnet.
- **Deploy timeout**: viem `waitForTransactionReceipt` needs `timeout: 180_000` (testnet RPC is slow) — already patched.
- **Keys**: `PRIVATE_KEY` (deployer `0x11DF…`) and `AGENT_KEY` (agent `0x85c6…`). Deploy script currently uses AGENT_KEY as both — consider separating for the "agent has limited authority" narrative.
- `FRED_API_KEY` is set (live data); demo uses forced scores via `agent score N`.

## Git
Remote: `https://github.com/emmaGH1/bulwark.git` (branch `master`). Commit at every milestone. `.env` is gitignored.
