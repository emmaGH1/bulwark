/**
 * Evidence bundle + canonical SHA-256 hash committed on-chain as `evidenceHash`.
 */
import { sha256, toHex } from "viem";
import type { Hex } from "viem";
import type { ScoreResult } from "./score";

export const MODEL = "bulwark-risk-v1";
export const WEIGHTS = { spread: 0.7, yield: 0.3 };

export interface Evidence {
  score: number;
  timestamp: number;
  series: { BAA10Y: number | null; DGS3MO: number | null };
  model: string;
  weights: { spread: number; yield: number };
  note: string;
}

export function buildEvidence(result: ScoreResult, timestamp: number): Evidence {
  return {
    score: result.score,
    timestamp,
    series: result.series,
    model: MODEL,
    weights: { ...WEIGHTS },
    note: result.note,
  };
}

/** Recursively sort object keys for a deterministic serialization. */
function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) out[key] = sortKeys(obj[key]);
    return out;
  }
  return value;
}

export function canonicalStringify(evidence: Evidence): string {
  return JSON.stringify(sortKeys(evidence));
}

/** SHA-256 of the canonical evidence JSON, as a 32-byte hex string. */
export function hashEvidence(evidence: Evidence): Hex {
  return sha256(toHex(new TextEncoder().encode(canonicalStringify(evidence))));
}
