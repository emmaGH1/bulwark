/**
 * Deploy the Bulwark stack to a running chain (anvil by default) and print addresses.
 *
 * Env: RPC_URL, AGENT_KEY (used as both deployer and RiskOracle agent), CHAIN_ID (default 31337).
 */
import type { Hex } from "viem";
import { deployAll } from "../src/contracts";

async function main(): Promise<void> {
  const rpcUrl = process.env.RPC_URL ?? "http://127.0.0.1:8545";
  const agentKey = (process.env.AGENT_KEY ?? process.env.DEPLOYER_KEY ?? process.env.PRIVATE_KEY) as Hex | undefined;
  if (!agentKey) throw new Error("missing AGENT_KEY (see .env.example)");
  const chainId = Number(process.env.CHAIN_ID ?? "31337");

  console.log(`deploying to ${rpcUrl} (chainId=${chainId})`);
  const d = await deployAll(rpcUrl, chainId, agentKey);

  console.log("\ndeployed addresses:");
  console.log(`  asset (BUSD) : ${d.asset}`);
  console.log(`  risky (TBOND): ${d.risky}`);
  console.log(`  vault (bVLT) : ${d.vault}`);
  console.log(`  oracle       : ${d.oracle}`);
  console.log(`  agent        : ${d.agent}`);
}

main().catch((err) => {
  console.error("deploy error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
