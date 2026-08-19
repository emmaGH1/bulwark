# AGENTS.md

Bulwark uses two kinds of AI agents. This documents both.

## 1. Off-chain Risk Agent (`agent/`)

The product's core AI component. A TypeScript (Node + viem) service that:

1. **Computes a risk score (0–100)** from FRED market data (`BAA10Y` credit spread + `DGS3MO` 3-mo T-bill yield) via a documented, reproducible model — or uses a forced demo score for seeding.
2. **Builds evidence** — a signed evidence JSON object + SHA-256 `evidenceHash`.
3. **Signs the score** via EIP-712 (domain `BulwarkRiskOracle`/`1`, struct `RiskUpdate(uint8 score,uint64 timestamp,bytes32 evidenceHash,uint256 nonce)`).
4. **Submits** `RiskOracle.updateScore(...)` on-chain.

The contract verifies the signature and enforces the bands — the agent only proposes. **"AI proposes, code disposes."**

### Commands (run from `agent/`)

```powershell
npm run deploy                # deploy contracts (reads .env)
npm run agent -- run          # compute score (FRED if key set, else demo) + submit
npm run agent -- score N      # force score N + submit (demo seed)
npm run e2e                   # full loop against local anvil
```

### Env (`.env` at repo root, gitignored)

`PRIVATE_KEY` (deployer), `AGENT_KEY` (agent signer), `RPC_URL` (mainnet 677), `TESTNET_RPC` (968), `CHAIN_ID`, `TESTNET_CHAIN_ID`, `FRED_API_KEY`.

## 2. Dev Agents (orchestrator workflow)

| Agent | Role |
|---|---|
| `@fixer` | Mechanical implementation (contracts, agent code, scripts) |
| `@designer` | ALL UI/UX — the dashboard and any user-facing frontend |
| `@oracle` | Architecture review / risk decisions |
| `@librarian` | Library & docs research |

The orchestrator coordinates, commits at every milestone, and never writes user-facing UI itself. Frontend always routes to `@designer`.
