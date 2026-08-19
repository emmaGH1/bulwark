/**
 * Bulwark risk-agent CLI.
 *
 *   agent run          compute score (FRED if FRED_API_KEY set, else demo) and submit
 *   agent score N      force score N (demo seed) and submit
 *
 * Env: RPC_URL, AGENT_KEY, ORACLE_ADDRESS, CHAIN_ID (default 31337), FRED_API_KEY (optional).
 */
import type { Address, Hex } from "viem";
import { submitScore, type AgentConfig } from "./agent";
import { demoScore, forcedScore, fredScore, type ScoreResult } from "./score";

function usage(): string {
  return [
    "usage:",
    "  agent run          compute score (FRED or demo) and submit on-chain",
    "  agent score N      force score N (demo) and submit on-chain",
    "",
    "env: RPC_URL, AGENT_KEY, ORACLE_ADDRESS, CHAIN_ID (default 31337), FRED_API_KEY (optional)",
  ].join("\n");
}

function loadConfig(): AgentConfig {
  const rpcUrl = process.env.RPC_URL;
  const agentKey = process.env.AGENT_KEY as Hex | undefined;
  const oracleAddress = process.env.ORACLE_ADDRESS as Address | undefined;
  if (!rpcUrl || !agentKey || !oracleAddress) {
    throw new Error("missing RPC_URL / AGENT_KEY / ORACLE_ADDRESS (see .env.example)");
  }
  const chainId = Number(process.env.CHAIN_ID ?? "31337");
  if (!Number.isInteger(chainId) || chainId <= 0) throw new Error(`invalid CHAIN_ID: ${process.env.CHAIN_ID}`);
  return { rpcUrl, agentKey, oracleAddress, chainId };
}

async function resolveScore(force?: number): Promise<ScoreResult> {
  if (force !== undefined) return forcedScore(force);
  const key = process.env.FRED_API_KEY;
  return key ? await fredScore(key) : demoScore();
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const cmd = args[0];

  if (cmd === "run" && args.length === 1) {
    const cfg = loadConfig();
    const result = await resolveScore();
    console.log(`[score] ${result.score} (source=${result.source}) — ${result.note}`);
    const out = await submitScore(cfg, result);
    console.log(JSON.stringify({ txHash: out.txHash, score: out.score, evidenceHash: out.evidenceHash }, null, 2));
    return;
  }

  if (cmd === "score" && args.length === 2) {
    const n = Number(args[1]);
    if (!Number.isFinite(n)) throw new Error(`invalid score: ${args[1]}`);
    const cfg = loadConfig();
    const result = await resolveScore(n);
    console.log(`[score] ${result.score} (forced demo) — ${result.note}`);
    const out = await submitScore(cfg, result);
    console.log(JSON.stringify({ txHash: out.txHash, score: out.score, evidenceHash: out.evidenceHash }, null, 2));
    return;
  }

  console.log(usage());
}

main().catch((err) => {
  console.error("agent error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
