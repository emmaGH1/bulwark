import { useState, useMemo } from 'react'
import {
  ShieldAlert,
  ShieldCheck,
  Copy,
  Check,
  FileCode2,
  Cpu,
  Layers,
  RefreshCw,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Slider } from '@/components/ui/slider'
import {
  spreadScore,
  yieldScore,
  computeScore,
  generateEvidence,
  generateEip712Message,
  SCENARIO_PRESETS,
  DE_RISK_THRESHOLD,
  RE_RISK_THRESHOLD,
} from '@/lib/riskScore'

export function StressTestSandbox() {
  const [baa10y, setBaa10y] = useState<number>(2.0)
  const [dgs3mo, setDgs3mo] = useState<number>(3.0)
  const [activePreset, setActivePreset] = useState<string | null>(null)
  const [copiedEip712, setCopiedEip712] = useState(false)
  const [copiedEvidence, setCopiedEvidence] = useState(false)

  // Calculate scores deterministically
  const sScore = useMemo(() => Math.round(spreadScore(baa10y)), [baa10y])
  const yScore = useMemo(() => Math.round(yieldScore(dgs3mo)), [dgs3mo])
  const composite = useMemo(() => computeScore(baa10y, dgs3mo), [baa10y, dgs3mo])

  // Generate evidence bundle and EIP-712 envelope
  const { canonicalJson, hash: evidenceHash } = useMemo(
    () => generateEvidence(baa10y, dgs3mo),
    [baa10y, dgs3mo]
  )

  const eip712Payload = useMemo(
    () => generateEip712Message(composite, evidenceHash, 12n),
    [composite, evidenceHash]
  )

  const isDeRiskTriggered = composite >= DE_RISK_THRESHOLD
  const isHysteresisHold = composite >= RE_RISK_THRESHOLD && composite < DE_RISK_THRESHOLD

  const handleSliderBaa10y = (val: number[]) => {
    setBaa10y(val[0])
    setActivePreset(null)
  }

  const handleSliderDgs3mo = (val: number[]) => {
    setDgs3mo(val[0])
    setActivePreset(null)
  }

  const handleApplyPreset = (presetId: string) => {
    const p = SCENARIO_PRESETS.find((item) => item.id === presetId)
    if (!p) return
    setActivePreset(presetId)
    setBaa10y(p.baa10y)
    setDgs3mo(p.dgs3mo)
  }

  const handleCopyEip712 = () => {
    navigator.clipboard.writeText(JSON.stringify(eip712Payload, null, 2))
    setCopiedEip712(true)
    setTimeout(() => setCopiedEip712(false), 2000)
  }

  const handleCopyEvidence = () => {
    navigator.clipboard.writeText(canonicalJson)
    setCopiedEvidence(true)
    setTimeout(() => setCopiedEvidence(false), 2000)
  }

  return (
    <section id="sandbox" className="scroll-fade scroll-mt-8 border-t border-white/10 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl space-y-10 px-5 sm:px-8">

        {/* Header & Amber Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-serif text-4xl leading-none tracking-tight text-stone-100 sm:text-5xl">
                Stress Test Sandbox
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Interactive macroeconomic simulation running the exact off-chain scoring algorithm and EIP-712 envelope generator.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setBaa10y(2.0)
              setDgs3mo(3.0)
              setActivePreset(null)
            }}
            className="font-mono text-xs border-slate-700 hover:border-slate-500 self-start md:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            Reset Parameters
          </Button>
        </div>

        {/* Quick Scenarios Selector */}
        <div className="space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                Quick Scenario Presets
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SCENARIO_PRESETS.map((p) => {
              const isActive = activePreset === p.id
              return (
                <button
                  key={p.id}
                  onClick={() => handleApplyPreset(p.id)}
                  className={`flex flex-col items-start p-3.5 rounded-xl border text-left transition-all ${
                    isActive
                      ? 'border-amber-500/80 bg-amber-950/30 shadow-lg shadow-amber-500/10'
                      : 'border-slate-800 bg-slate-900/60 hover:bg-slate-900 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-sm font-semibold text-white">{p.name}</span>
                    <span className="text-xs font-mono text-slate-400">
                      {p.baa10y}% / {p.dgs3mo}%
                    </span>
                  </div>
                  <span className="text-xs text-slate-400 mt-1 line-clamp-2">{p.subtitle}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Main Grid: Controls vs Live Simulation Outputs */}
        <div className="grid gap-6 lg:grid-cols-12">

          {/* Left Column: Interactive Macro Sliders & Scoring Breakdown */}
          <div className="lg:col-span-6 space-y-6">

            <Card className="border-white/10 bg-white/[0.035] shadow-xl">
              <CardHeader className="pb-4">
                <CardTitle className="text-base text-white flex items-center justify-between">
                  <span>Macroeconomic Telemetry Inputs</span>
                  <Badge variant="secondary" className="font-mono text-[11px]">
                    FRED Series
                  </Badge>
                </CardTitle>
                <CardDescription>
                  Adjust Moody’s corporate spread and short-term bill rates to observe real-time risk rebalancing.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">

                {/* BAA10Y Slider */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-semibold text-slate-200">BAA10Y (Credit Spread)</span>
                      <p className="text-[11px] text-slate-400 font-mono">Moody's Baa Corporate Yield &minus; 10Y Treasury</p>
                    </div>
                    <span className="text-base font-mono font-bold text-amber-400 bg-amber-950/40 px-2.5 py-0.5 rounded border border-amber-500/30">
                      {baa10y.toFixed(2)}%
                    </span>
                  </div>
                  <Slider
                    min={0.5}
                    max={7.5}
                    step={0.05}
                    value={[baa10y]}
                    onValueChange={handleSliderBaa10y}
                    className="py-2"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500">
                    <span>0.50% (Ultra Safe)</span>
                    <span>1.00% (Sub-score 0)</span>
                    <span>5.00% (Sub-score 100)</span>
                    <span>7.50% (Extreme)</span>
                  </div>
                </div>

                {/* DGS3MO Slider */}
                 <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-semibold text-slate-200">DGS3MO (Short-Rate Yield)</span>
                      <p className="text-[11px] text-slate-400 font-mono">3-Month Treasury Bill Secondary Rate</p>
                    </div>
                    <span className="text-base font-mono font-bold text-stone-200 bg-white/[0.06] px-2.5 py-0.5 rounded border border-white/15">
                      {dgs3mo.toFixed(2)}%
                    </span>
                  </div>
                  <Slider
                    min={0.0}
                    max={8.5}
                    step={0.05}
                    value={[dgs3mo]}
                    onValueChange={handleSliderDgs3mo}
                    className="py-2"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500">
                    <span>0.00% (ZIRP)</span>
                    <span>0.50% (Sub-score 0)</span>
                    <span>5.50% (Sub-score 100)</span>
                    <span>8.50% (Volcker Rate)</span>
                  </div>
                </div>

                {/* Mathematical Formula Breakdown Card */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3 font-mono text-xs">
                  <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-2">
                    <span className="flex items-center gap-1.5 text-stone-200 font-semibold uppercase">
                      <Cpu className="h-3.5 w-3.5" />
                      Formula Weights
                    </span>
                    <span>0.7 &times; Spread + 0.3 &times; Yield</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Spread Sub-Score (70%):</span>
                    <span className="font-semibold text-slate-200">
                      {sScore} / 100 <span className="text-slate-500 text-[11px]">({(0.7 * sScore).toFixed(1)} pts)</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Yield Sub-Score (30%):</span>
                    <span className="font-semibold text-slate-200">
                      {yScore} / 100 <span className="text-slate-500 text-[11px]">({(0.3 * yScore).toFixed(1)} pts)</span>
                    </span>
                  </div>

                   <div className="flex items-center justify-between pt-2 border-t border-white/10 text-sm">
                    <span className="text-white font-bold uppercase">Composite Score:</span>
                     <span className={`font-mono font-bold text-lg ${isDeRiskTriggered ? 'text-rose-400' : isHysteresisHold ? 'text-amber-400' : 'text-stone-200'}`}>
                      {composite} / 100
                    </span>
                  </div>
                </div>

              </CardContent>
            </Card>

          </div>

          {/* Right Column: Simulated Allocation Bar & EIP-712 Payload Card */}
          <div className="lg:col-span-6 space-y-6">

            {/* Simulated Allocation Response Card */}
            <Card className="border-white/10 bg-white/[0.035] shadow-xl">
              <CardHeader className="pb-4">
                <CardTitle className="text-base text-white flex items-center justify-between">
                  <span>Simulated Vault Response</span>
                  {isDeRiskTriggered ? (
                    <Badge variant="destructive" className="font-mono text-xs">
                      <ShieldAlert className="h-3.5 w-3.5 mr-1" />
                      TRIGGER DE-RISK (&ge; 70)
                    </Badge>
                  ) : isHysteresisHold ? (
                    <Badge variant="caution" className="font-mono text-xs">
                      <Layers className="h-3.5 w-3.5 mr-1" />
                      HYSTERESIS HOLD (50-69)
                    </Badge>
                  ) : (
                    <Badge variant="safe" className="font-mono text-xs">
                      <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                      SAFE · RISK-ON (&lt; 50)
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  How the smart contract vault would reallocate capital upon receiving this verified score.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">

                {/* Visual Split Bar */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-300 font-semibold">
                      {isDeRiskTriggered ? 'BUSD Reserve: 100%' : 'BUSD Reserve: 30%'}
                    </span>
                    <span className="text-slate-300 font-semibold">
                      {isDeRiskTriggered ? 'TBOND (Risky): 0%' : 'TBOND (Risky): 70%'}
                    </span>
                  </div>

                  <div className="h-6 w-full rounded-lg overflow-hidden flex bg-slate-950 border border-slate-800">
                    <div
                       className="bg-stone-300 flex items-center justify-center text-[10px] font-mono font-bold text-stone-950 transition-all duration-500"
                      style={{ width: isDeRiskTriggered ? '100%' : '30%' }}
                    >
                      {isDeRiskTriggered ? '100% BUSD (PROTECTED)' : '30% BUSD'}
                    </div>
                    <div
                       className="bg-stone-700 flex items-center justify-center text-[10px] font-mono font-bold text-stone-100 transition-all duration-500"
                      style={{ width: isDeRiskTriggered ? '0%' : '70%' }}
                    >
                      {!isDeRiskTriggered && '70% TBOND'}
                    </div>
                  </div>
                </div>

                {/* Explanation text */}
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs font-mono text-slate-300 leading-relaxed">
                  {isDeRiskTriggered && (
                    <span className="text-rose-300">
                      <strong>Threshold Breached:</strong> Score ({composite}) exceeds the &ge;70 de-risk cutoff. The keeper triggers an on-chain transaction unwinding all risky TBOND assets into stable BUSD.
                    </span>
                  )}
                  {isHysteresisHold && (
                    <span className="text-amber-300">
                      <strong>Hysteresis Dampening:</strong> Score ({composite}) is in the 50&ndash;69 band. If currently risk-on, the vault remains risk-on to prevent rapid flip-flopping and slippage churn.
                    </span>
                  )}
                  {!isDeRiskTriggered && !isHysteresisHold && (
                     <span className="text-stone-200">
                      <strong>Safe Expansion:</strong> Score ({composite}) is low. The vault actively earns tokenized treasury yield with 70% in TBOND and 30% liquid BUSD buffer.
                    </span>
                  )}
                </div>

              </CardContent>
            </Card>

            {/* Generated EIP-712 & Canonical Evidence Card */}
            <Card className="border-white/10 bg-white/[0.035] shadow-xl">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm text-white flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-stone-300" />
                    EIP-712 Envelope &amp; Evidence Hash
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={handleCopyEvidence}
                      className="font-mono text-[11px]"
                    >
                       {copiedEvidence ? <Check className="h-3 w-3 text-stone-200 mr-1" /> : <Copy className="h-3 w-3 mr-1" />}
                      {copiedEvidence ? 'Copied Evidence' : 'Copy Evidence'}
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={handleCopyEip712}
                      className="font-mono text-[11px]"
                    >
                       {copiedEip712 ? <Check className="h-3 w-3 text-stone-200 mr-1" /> : <Copy className="h-3 w-3 mr-1" />}
                      {copiedEip712 ? 'Copied EIP-712' : 'Copy EIP-712'}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">

                {/* Evidence Hash Display */}
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-1">
                    SHA-256 Evidence Hash (Committed On-Chain)
                  </div>
                  <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2.5 font-mono text-[11px] text-stone-300 break-all select-all">
                    {evidenceHash}
                  </div>
                </div>

                {/* EIP-712 JSON Viewer */}
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 max-h-48 overflow-y-auto font-mono text-[11px] text-slate-300 leading-relaxed">
                  <pre>{JSON.stringify(eip712Payload, null, 2)}</pre>
                </div>

              </CardContent>
            </Card>

          </div>

        </div>

      </div>
    </section>
  )
}
