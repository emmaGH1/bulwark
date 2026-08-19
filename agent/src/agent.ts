/**
 * Off-chain risk-agent submission loop: score -> evidence -> sign -> submit.
 */
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { loadArtifact } from "./contracts";
import { signRiskUpdate } from "./sign";
import { buildEvidence, hashEvidence, type Evidence } from "./evidence";
import type { ScoreResult } from "./score";

// TODO: blob submission is a later phase. For now we commit a zero blob
// versioned hash so the on-chain call matches the oracle's signature.
export const ZERO_BLOB: Hex = `0x${"00".repeat(32)}`;

export interface AgentConfig {
  rpcUrl: string;
  agentKey: Hex;
  oracleAddress: Address;
  chainId: number;
}

export interface SubmitResult {
  txHash: Hex;
  score: number;
  evidenceHash: Hex;
  evidence: Evidence;
  nonce: bigint;
}

export async function submitScore(cfg: AgentConfig, result: ScoreResult): Promise<SubmitResult> {
  const chain = defineChain({
    id: cfg.chainId,
    name: "Bulwark",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [cfg.rpcUrl] } },
  });
  const account = privateKeyToAccount(cfg.agentKey);
  const publicClient = createPublicClient({ chain, transport: http(cfg.rpcUrl) });
  const walletClient = createWalletClient({ chain, account, transport: http(cfg.rpcUrl) });
  const oracleAbi = loadArtifact("RiskOracle").abi;

  const lastNonce = (await publicClient.readContract({
    address: cfg.oracleAddress,
    abi: oracleAbi,
    functionName: "lastNonce",
  })) as bigint;
  const nonce = lastNonce + 1n;

  // Sign against the on-chain head timestamp so the update is never "stale".
  const block = await publicClient.getBlock();
  const timestamp = Number(block.timestamp);
  const evidence = buildEvidence(result, timestamp);
  const evidenceHash = hashEvidence(evidence);

  const signature = await signRiskUpdate(account, cfg.chainId, cfg.oracleAddress, {
    score: result.score,
    timestamp,
    evidenceHash,
    nonce,
  });

  const hash = await walletClient.writeContract({
    address: cfg.oracleAddress,
    abi: oracleAbi,
    functionName: "updateScore",
    args: [{ score: result.score, timestamp, evidenceHash, nonce }, ZERO_BLOB, signature],
  });
  const receipt = await publicClient.waitForTransactionReceipt({
    hash,
    timeout: 180_000,
    pollingInterval: 2_000,
  });

  return { txHash: receipt.transactionHash, score: result.score, evidenceHash, evidence, nonce };
}
