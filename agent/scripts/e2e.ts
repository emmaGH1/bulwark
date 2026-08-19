/**
 * Local end-to-end demo against anvil (chain id 31337):
 *   1. spawn anvil on a port
 *   2. deploy the Bulwark stack
 *   3. mint + deposit BUSD into the vault
 *   4. submit score 75 (de-risk)  -> assert risky == 0 and deRisked == true
 *   5. skip cooldown (1 day)
 *   6. submit score 40 (re-risk)  -> assert risky == 70% of totalAssets
 */
import { spawn } from "node:child_process";
import { createPublicClient, createTestClient, http, parseEther, type Hex } from "viem";
import { deployAll } from "../src/contracts";
import { submitScore } from "../src/agent";
import { forcedScore } from "../src/score";

const PORT = 8545;
const RPC_URL = `http://127.0.0.1:${PORT}`;
const CHAIN_ID = 31337;
// anvil default account #0
const AGENT_KEY: Hex = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const DEPOSIT = parseEther("1000");

function findAnvil(): string {
  const env = process.env.ANVIL_PATH;
  if (env) return env;
  const known = "C:\\Users\\Emma0\\.foundry\\bin\\anvil.exe";
  return process.platform === "win32" ? known : "anvil";
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForRpc(publicClient: { getBlockNumber: () => Promise<unknown> }, timeoutMs = 20000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await publicClient.getBlockNumber();
      return;
    } catch {
      await sleep(200);
    }
  }
  throw new Error("anvil did not come up in time");
}

function check(name: string, cond: boolean): boolean {
  console.log(`${cond ? "PASS" : "FAIL"}: ${name}`);
  return cond;
}

async function main(): Promise<void> {
  const anvilPath = findAnvil();
  const anvil = spawn(anvilPath, ["--port", String(PORT), "--chain-id", String(CHAIN_ID), "--silent"]);
  let anvilErr = "";
  anvil.stderr.on("data", (d: Buffer) => (anvilErr += d.toString()));
  anvil.on("exit", () => (anvilErr += "[anvil exited]\n"));

  let ok = true;
  try {
    const publicClient = createPublicClient({ transport: http(RPC_URL) });
    const testClient = createTestClient({
      mode: "anvil",
      transport: http(RPC_URL),
    });
    await waitForRpc(publicClient);
    console.log("anvil up");

    const d = await deployAll(RPC_URL, CHAIN_ID, AGENT_KEY);
    console.log(`deployed vault=${d.vault} oracle=${d.oracle} agent=${d.agent}`);

    // mint BUSD to agent + deposit into vault
    const mintHash = await d.walletClient.writeContract({
      address: d.asset,
      abi: d.abis.asset,
      functionName: "mint",
      args: [d.account.address, DEPOSIT],
    });
    await d.publicClient.waitForTransactionReceipt({
      hash: mintHash,
      timeout: 180_000,
      pollingInterval: 2_000,
    });

    const approveHash = await d.walletClient.writeContract({
      address: d.asset,
      abi: d.abis.asset,
      functionName: "approve",
      args: [d.vault, DEPOSIT],
    });
    await d.publicClient.waitForTransactionReceipt({
      hash: approveHash,
      timeout: 180_000,
      pollingInterval: 2_000,
    });

    const depositHash = await d.walletClient.writeContract({
      address: d.vault,
      abi: d.abis.vault,
      functionName: "deposit",
      args: [DEPOSIT, d.account.address],
    });
    await d.publicClient.waitForTransactionReceipt({
      hash: depositHash,
      timeout: 180_000,
      pollingInterval: 2_000,
    });
    console.log(`deposited ${DEPOSIT} BUSD into vault`);

    const cfg = {
      rpcUrl: RPC_URL,
      agentKey: AGENT_KEY,
      oracleAddress: d.oracle,
      chainId: CHAIN_ID,
    };

    // 4. de-risk (score 75 >= DE_RISK_THRESHOLD 70)
    const derisk = await submitScore(cfg, forcedScore(75));
    const riskyAfterDerisk = (await d.publicClient.readContract({
      address: d.risky,
      abi: d.abis.risky,
      functionName: "balanceOf",
      args: [d.vault],
    })) as bigint;
    const deRisked = (await d.publicClient.readContract({
      address: d.oracle,
      abi: d.abis.oracle,
      functionName: "deRisked",
    })) as boolean;
    ok = check("de-risk: riskyToken balance of vault == 0", riskyAfterDerisk === 0n) && ok;
    ok = check("de-risk: RiskOracle.deRisked == true", deRisked === true) && ok;

    // 5. advance past the 1-day cooldown so the re-risk is accepted
    await testClient.increaseTime({ seconds: 86401 });
    await testClient.mine({ blocks: 1 });
    console.log("advanced time 1 day past cooldown");

    // 6. re-risk (score 40 < RE_RISK_THRESHOLD 50)
    const rerisk = await submitScore(cfg, forcedScore(40));
    const riskyAfterRerisk = (await d.publicClient.readContract({
      address: d.risky,
      abi: d.abis.risky,
      functionName: "balanceOf",
      args: [d.vault],
    })) as bigint;
    const totalAssets = (await d.publicClient.readContract({
      address: d.vault,
      abi: d.abis.vault,
      functionName: "totalAssets",
    })) as bigint;
    const target = (totalAssets * 70n) / 100n;
    ok = check(`re-risk: risky == 70% of totalAssets (${riskyAfterRerisk} vs ${target})`, riskyAfterRerisk === target) && ok;

    console.log(`\nderisk tx: ${derisk.txHash}`);
    console.log(`rerisk tx: ${rerisk.txHash}`);
  } catch (err) {
    ok = false;
    console.error("e2e error:", err instanceof Error ? err.message : err);
    if (anvilErr.trim()) console.error("anvil stderr:\n" + anvilErr);
  } finally {
    anvil.kill();
    await sleep(300);
  }

  console.log(`\n===== ${ok ? "PASS" : "FAIL"} =====`);
  process.exit(ok ? 0 : 1);
}

main();
