/**
 * Read Foundry build artifacts and deploy the Bulwark contract stack.
 */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  http,
  type Abi,
  type Address,
  type Chain,
  type Hex,
  type PublicClient,
  type Transport,
  type WalletClient,
} from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { anvil } from "viem/chains";

const AGENT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const WORKSPACE = resolve(AGENT_ROOT, "..");

export interface Artifact {
  abi: Abi;
  bytecode: Hex;
}

/** Load a compiled contract artifact from contracts/out/<Name>.sol/<Name>.json. */
export function loadArtifact(contract: string): Artifact {
  const path = resolve(WORKSPACE, "contracts", "out", `${contract}.sol`, `${contract}.json`);
  const raw = JSON.parse(readFileSync(path, "utf8")) as { abi: Abi; bytecode: { object: Hex } };
  return { abi: raw.abi, bytecode: raw.bytecode.object };
}

export interface DeployResult {
  asset: Address;
  risky: Address;
  vault: Address;
  oracle: Address;
  agent: Address;
  publicClient: PublicClient<Transport, Chain>;
  walletClient: WalletClient<Transport, Chain, PrivateKeyAccount>;
  account: PrivateKeyAccount;
  abis: { asset: Abi; risky: Abi; vault: Abi; oracle: Abi };
}

async function deploy(
  walletClient: WalletClient<Transport, Chain, PrivateKeyAccount>,
  publicClient: PublicClient<Transport, Chain>,
  account: PrivateKeyAccount,
  abi: Abi,
  bytecode: Hex,
  args: unknown[],
): Promise<Address> {
  const hash = await walletClient.deployContract({ account, abi, bytecode, args });
  const receipt = await publicClient.waitForTransactionReceipt({
    hash,
    timeout: 180_000,
    pollingInterval: 2_000,
  });
  return receipt.contractAddress as Address;
}

/**
 * Deploy the full Bulwark stack and wire vault.setRiskOracle(oracle).
 * The private key is used both as deployer and as the RiskOracle agent.
 */
export async function deployAll(rpcUrl: string, chainId: number, agentKey: Hex): Promise<DeployResult> {
  const chain: Chain = { ...anvil, id: chainId };
  const account = privateKeyToAccount(agentKey);
  const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
  const walletClient = createWalletClient({ chain, account, transport: http(rpcUrl) });

  const assetArtifact = loadArtifact("MockERC20");
  const vaultArtifact = loadArtifact("BulwarkVault");
  const oracleArtifact = loadArtifact("RiskOracle");

  const asset = await deploy(walletClient, publicClient, account, assetArtifact.abi, assetArtifact.bytecode, [
    "Bulwark USD",
    "BUSD",
  ]);
  const risky = await deploy(walletClient, publicClient, account, assetArtifact.abi, assetArtifact.bytecode, [
    "Bulwark T-Bond",
    "TBOND",
  ]);
  const vault = await deploy(walletClient, publicClient, account, vaultArtifact.abi, vaultArtifact.bytecode, [
    asset,
    risky,
    "Bulwark Vault",
    "bVLT",
  ]);
  const oracle = await deploy(walletClient, publicClient, account, oracleArtifact.abi, oracleArtifact.bytecode, [
    vault,
    account.address,
    BigInt(chainId),
  ]);

  const setOracleHash = await walletClient.writeContract({
    address: vault,
    abi: vaultArtifact.abi,
    functionName: "setRiskOracle",
    args: [oracle],
  });
  await publicClient.waitForTransactionReceipt({
    hash: setOracleHash,
    timeout: 180_000,
    pollingInterval: 2_000,
  });

  return {
    asset,
    risky,
    vault,
    oracle,
    agent: account.address,
    publicClient,
    walletClient,
    account,
    abis: {
      asset: assetArtifact.abi,
      risky: assetArtifact.abi,
      vault: vaultArtifact.abi,
      oracle: oracleArtifact.abi,
    },
  };
}
