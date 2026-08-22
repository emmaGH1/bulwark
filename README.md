# Bulwark

**AI risk-keeper for tokenized real-world assets.** Deposit into an ERC-4626 vault; an off-chain AI agent continuously scores the underlying credit risk from real Fed data; when risk crosses a band, the vault automatically de-risks on-chain — every decision signed (EIP-712) and independently verifiable on the explorer.

> **"AI proposes, code disposes."** The agent can only propose a signed score; the contract verifies the signature, enforces the bands, and moves the funds. The agent cannot move a dollar outside its mandate.

Built for the **BOT Chain Builder Challenge #2 (AI × RWA)**.

## The loop

1. **Deposit** stablecoin into the vault (ERC-4626).
2. The off-chain **risk agent** scores the vault's underlying asset (0–100) from FRED data (`BAA10Y` credit spread + `DGS3MO` 3-mo T-bill yield).
3. The agent **signs** the score (EIP-712) and submits it to the `RiskOracle`.
4. The contract **verifies** the signature and enforces hysteresis bands: **score ≥ 70 → de-risk** (move risky → stable); **score < 50 → re-risk**.
5. Every decision emits an on-chain event carrying a SHA-256 `evidenceHash` — a permanent, verifiable audit trail.

## Architecture

| Component | Path | Description |
|---|---|---|
| Contracts | `contracts/` | Solidity (Foundry): `BulwarkVault` (ERC-4626), `RiskOracle` (EIP-712 bands), `MockERC20`. |
| Risk agent | `agent/` | TypeScript (viem): score → evidence → sign → submit. |
| Dashboard | `dashboard/` | Vite + React + wagmi risk terminal. |

## Score model (documented, reproducible)

```
spreadScore = clamp((BAA10Y - 1.0) / 4.0 * 100, 0, 100)   # credit-spread widening
yieldScore  = clamp((DGS3MO - 0.5) / 5.0 * 100, 0, 100)   # short-yield stress
score       = round(0.7 * spreadScore + 0.3 * yieldScore) # 0–100
```

Hysteresis: **de-risk ≥ 70**, **re-risk < 50**, 24h cooldown (skipped on the first rebalance).

## Security

- **18/18 Foundry tests** — signature auth (wrong signer / tampered / replay / stale), hysteresis no-thrash, cooldown, always-withdrawable, bootstrap seeding.
- The agent's key can only sign scores; `rebalance` is oracle-only; users can **always withdraw** (no gating, no haircut).

## Deployments

### Testnet (chain 968 — https://scan.bohr.life)

| Contract | Address |
|---|---|
| BUSD (asset) | `0xa7d8f83520aba0dfaff57a17851e7eaf47359d55` |
| TBOND (risky) | `0x1f6ca430966ca10eb48ca766edeb5542ea190183` |
| Vault (bVLT) | `0x676218f6a111a90c7c2d419be7d1bbfd49780c6d` |
| Oracle | `0x204c3a417dbf94722bf73d42d2ca52106f1be707` |

De-risk proof tx: https://scan.bohr.life/tx/0x89d811a449ea5416d3262339bf3a872a02555a7536a6da35cc301288d14755da

All 4 contracts **verified** on Blockscout (source + ABI public).

### Mainnet (chain 677 — https://scan.botchain.ai)

| Contract | Address |
|---|---|
| BUSD (asset) | `0xea106fd7d50964f218b757c2491ee77bf62ef8cc` |
| TBOND (risky) | `0xd92eee550f2a2376be21af7619bbcf4ad119bbf0` |
| Vault (bVLT) | `0x8be25fb933ee8488e729ec2e8aafa88312f4c2c1` |
| Oracle | `0x994825af420c0891acac2dc6418c84b1497f66c5` |

- Bootstrap tx: https://scan.botchain.ai/tx/0x6d06398e0f52ce4e136b0947ac646cb5ebedb47a41f5829c1be46437e072ebbe
- De-risk proof tx: https://scan.botchain.ai/tx/0x50dfe16b2d08b96861fed1029fb14995feaac2027baf449d90290b1ac6e27665

## Try it

```powershell
# Full loop against local anvil (self-contained)
cd agent
npm install
npm run e2e

# On testnet: deploy -> bootstrap -> fire a breach -> de-risk
npm run deploy                    # prints addresses
# vault.bootstrap(700e18, 300e18) # seed the risk-on state
npm run agent -- score 75         # AI fires the breach -> vault de-risks
npm run agent -- run              # compute a live score from FRED and submit
```

Contracts: `forge test` in `contracts/` (18 passing).

## Repo layout

- `contracts/` — Foundry contracts + tests
- `agent/` — off-chain risk agent
- `dashboard/` — frontend
- `context/` — hackathon briefs
- `AGENTS.md`, `handover.md`, `CONTEXT.md` — project docs
