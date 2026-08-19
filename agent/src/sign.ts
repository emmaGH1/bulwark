/**
 * EIP-712 signing for the RiskOracle contract.
 *
 * Matches RiskOracle.sol:
 *   domain { name:"BulwarkRiskOracle", version:"1", chainId, verifyingContract }
 *   types  RiskUpdate(uint8 score,uint64 timestamp,bytes32 evidenceHash,uint256 nonce)
 */
import type { Hex } from "viem";
import type { PrivateKeyAccount } from "viem/accounts";

export interface RiskUpdate {
  score: number;
  timestamp: number; // uint64, unix seconds
  evidenceHash: Hex;
  nonce: bigint;
}

export const RISK_UPDATE_TYPES = {
  RiskUpdate: [
    { name: "score", type: "uint8" },
    { name: "timestamp", type: "uint64" },
    { name: "evidenceHash", type: "bytes32" },
    { name: "nonce", type: "uint256" },
  ],
} as const;

export function buildDomain(chainId: number, verifyingContract: Hex) {
  return { name: "BulwarkRiskOracle", version: "1", chainId, verifyingContract };
}

/** Sign a RiskUpdate and return the r,s,v packed signature expected by the contract. */
export async function signRiskUpdate(
  account: PrivateKeyAccount,
  chainId: number,
  oracleAddress: Hex,
  update: RiskUpdate,
): Promise<Hex> {
  return account.signTypedData({
    domain: buildDomain(chainId, oracleAddress),
    types: RISK_UPDATE_TYPES,
    primaryType: "RiskUpdate",
    message: {
      score: update.score,
      timestamp: BigInt(update.timestamp),
      evidenceHash: update.evidenceHash,
      nonce: update.nonce,
    },
  });
}
