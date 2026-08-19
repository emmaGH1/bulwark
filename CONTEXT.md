# Context — Bulwark (BOT Chain Builder Challenge #2)

## The hackathon
- BOT Chain Builder Challenge #2, theme **"AI × RWA"**. Prize pool up to 5,000 USDT (quality-first).
- **Deadline: Aug 22 23:59 UTC+8. Demo Day: Aug 24. Winners: Aug 30.**
- Tracks: **RWA (highest priority, dedicated review focus)** + AI Native.
- Judging: Product Completion 30%, Mainnet Integration 25%, Innovation 20%, UX 15%, Tech Quality 10%.
- Mandatory: mainnet deploy, public product + complete loop, wallet connect, public site, GitHub repo, original work.

## Why Bulwark
The builder lost Challenge #1 with **Agon** — a testnet-only "agent economy simulator." Loss causes (inverted here):
1. Testnet not mainnet → Bulwark deploys mainnet by end of Day 2.
2. Simulator not product → Bulwark is a complete user/business loop (real funds move).
3. AI as demo garnish → Bulwark's AI is the on-chain decision-maker (signed score → enforced rebalance).

## Strategy
- **Hybrid AI×RWA** stacks both tracks. Uses the exact **"bounded discretion / AI proposes, code disposes"** pattern that won 3× in Challenge #1 (BOTSpend, PulseGrid, Swarm Escrow).
- 55% of the rubric is completion + mainnet depth → build ONE perfect loop, not five features.
- Chain-specific wins that score the 25% integration line: **blobs** (evidence), **gasless** (paymaster), **fast blocks** (live rebalancing).

## The 3-min pitch skeleton
1. **Hook** — "Tokenized treasuries hold billions on-chain, and nobody watches the risk between mint and redemption."
2. **Live loop** — gasless deposit → risk gauge → fire breach → vault de-risks on mainnet in ~2s.
3. **Under the hood** — "The AI signs a score (EIP-712), evidence goes in a blob, the contract enforces the bands — the AI can't move a dollar outside its mandate." + test counts.
4. **Impact** — RWA risk infrastructure; basis points on protected TVL.
5. **Close** — "Everything you saw is verifiable on scan.botchain.ai. Addresses in the repo."

## Repo layout
- `contracts/` — Foundry: `BulwarkVault` (ERC-4626) + `RiskOracle` (EIP-712 bands) + mocks. 14 tests.
- `agent/` — TypeScript risk agent (score → sign → submit) + deploy/e2e scripts.
- `dashboard/` — Vite + React + wagmi (scaffold; design TBD).
- `context/` — hackathon briefs (previous + current).
- `AGENTS.md`, `handover.md`, `CONTEXT.md` — session docs.
