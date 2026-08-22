import { sha256, toHex, type Hex } from 'viem'

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x))
}

/** Credit-spread sub-score: 0 at BAA10Y <= 1.0, 100 at BAA10Y >= 5.0. */
export function spreadScore(baa10y: number): number {
  return clamp(((baa10y - 1.0) / 4.0) * 100, 0, 100)
}

/** Short-rate sub-score: 0 at DGS3MO <= 0.5, 100 at DGS3MO >= 5.5. */
export function yieldScore(dgs3mo: number): number {
  return clamp(((dgs3mo - 0.5) / 5.0) * 100, 0, 100)
}

/** Weighted composite score, rounded to an integer in [0,100]. */
export function computeScore(baa10y: number, dgs3mo: number): number {
  return clamp(Math.round(0.7 * spreadScore(baa10y) + 0.3 * yieldScore(dgs3mo)), 0, 100)
}

export const DE_RISK_THRESHOLD = 70
export const RE_RISK_THRESHOLD = 50

export interface ScenarioPreset {
  id: string
  name: string
  subtitle: string
  baa10y: number
  dgs3mo: number
  description: string
  expectedAction: 'REMAIN_RISK_ON' | 'DE_RISK' | 'HOLD_HYSTERESIS'
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'normal',
    name: 'Normal Expansion',
    subtitle: 'Healthy credit spreads & neutral rates',
    baa10y: 1.85,
    dgs3mo: 2.25,
    description: 'Corporate spreads are tight (1.85%) and 3M Treasury yields are steady (2.25%). Risk score ~27. Vault maintains risk-on 70% TBOND / 30% BUSD.',
    expectedAction: 'REMAIN_RISK_ON',
  },
  {
    id: 'inversion',
    name: 'Yield Curve Inversion',
    subtitle: 'Elevated short rates, tight liquidity',
    baa10y: 2.30,
    dgs3mo: 5.40,
    description: 'Fed aggressive hiking pushes 3M bills to 5.40% while corporate spreads remain resilient (2.30%). Risk score ~52 (Hysteresis zone).',
    expectedAction: 'HOLD_HYSTERESIS',
  },
  {
    id: 'crisis-2008',
    name: '2008 Credit Crunch',
    subtitle: 'Severe credit spread blowout',
    baa10y: 5.65,
    dgs3mo: 1.10,
    description: 'Credit markets freeze and Baa spread spikes to 5.65%. Risk score ~74. Vault immediately triggers de-risk: 100% stable exit to BUSD.',
    expectedAction: 'DE_RISK',
  },
  {
    id: 'svb-2023',
    name: '2023 SVB Liquidity Squeeze',
    subtitle: 'High rates + acute credit panic',
    baa10y: 3.40,
    dgs3mo: 5.15,
    description: 'Simultaneous high cost of capital (5.15%) and rapid widening of corporate risk premiums (3.40%). Score ~70. Immediate threshold breach.',
    expectedAction: 'DE_RISK',
  },
]

export interface EvidenceBundle {
  score: number
  timestamp: number
  series: {
    BAA10Y: number
    DGS3MO: number
  }
  model: string
  weights: {
    spread: number
    yield: number
  }
  note: string
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(obj).sort()) out[key] = sortKeys(obj[key])
    return out
  }
  return value
}

export function generateEvidence(
  baa10y: number,
  dgs3mo: number,
  timestamp = Math.floor(Date.now() / 1000)
): { evidence: EvidenceBundle; canonicalJson: string; hash: Hex } {
  const score = computeScore(baa10y, dgs3mo)
  const evidence: EvidenceBundle = {
    score,
    timestamp,
    series: { BAA10Y: baa10y, DGS3MO: dgs3mo },
    model: 'bulwark-risk-v1',
    weights: { spread: 0.7, yield: 0.3 },
    note: `Sandbox simulation: BAA10Y=${baa10y}%, DGS3MO=${dgs3mo}%`,
  }

  const canonicalJson = JSON.stringify(sortKeys(evidence), null, 2)
  const hash = sha256(toHex(new TextEncoder().encode(JSON.stringify(sortKeys(evidence)))))

  return { evidence, canonicalJson, hash }
}

export function generateEip712Message(
  score: number,
  evidenceHash: Hex,
  nonce: bigint = 1n,
  chainId: number = 677,
  verifyingContract: string = '0x994825af420c0891acac2dc6418c84b1497f66c5'
) {
  return {
    domain: {
      name: 'BulwarkRiskOracle',
      version: '1',
      chainId,
      verifyingContract,
    },
    types: {
      RiskUpdate: [
        { name: 'score', type: 'uint8' },
        { name: 'timestamp', type: 'uint64' },
        { name: 'evidenceHash', type: 'bytes32' },
        { name: 'nonce', type: 'uint256' },
      ],
    },
    primaryType: 'RiskUpdate',
    message: {
      score,
      timestamp: Math.floor(Date.now() / 1000),
      evidenceHash,
      nonce: nonce.toString(),
    },
  }
}
