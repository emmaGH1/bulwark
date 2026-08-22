import { useState } from 'react'
import { ArrowDown, ArrowRight, Check, ChevronDown, FileCheck2, LockKeyhole } from 'lucide-react'

const steps = [
  { number: '01', title: 'Observe', detail: 'Macro signals arrive from FRED: BAA10Y credit spreads and DGS3MO Treasury yields.' },
  { number: '02', title: 'Score', detail: 'A reproducible 0-100 model turns those signals into a bounded risk proposal.' },
  { number: '03', title: 'Sign', detail: 'The agent signs the score, timestamp, nonce, and evidence hash with EIP-712.' },
  { number: '04', title: 'Enforce', detail: 'RiskOracle verifies the signature and applies the approved threshold policy.' },
  { number: '05', title: 'Protect', detail: 'The vault changes posture and emits a decision that anyone can inspect on-chain.' },
]

export function ArchitectureSection() {
  const [formulaOpen, setFormulaOpen] = useState(false)

  return (
    <section id="architecture" className="scroll-fade bg-[#111110] py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-stone-500">How it works</p>
            <h2 className="mt-5 max-w-lg font-serif text-5xl leading-[0.96] tracking-[-0.04em] text-stone-100 sm:text-6xl">A decision you can inspect.</h2>
            <p className="mt-6 max-w-md text-base leading-7 text-stone-400">Bulwark does not ask you to trust an autonomous agent. It limits what the agent can propose, proves what it observed, and lets the contract enforce the allowed response.</p>
            <button onClick={() => setFormulaOpen(!formulaOpen)} className="mt-8 flex items-center gap-3 border-b border-white/20 pb-2 text-sm text-stone-200 hover:border-white/50" aria-expanded={formulaOpen}>
              <span>View the scoring model</span><ChevronDown className={`h-4 w-4 transition-transform ${formulaOpen ? 'rotate-180' : ''}`} />
            </button>
            {formulaOpen && <div className="mt-4 max-w-md border-l border-white/20 pl-4 font-mono text-xs leading-6 text-stone-400">score = 0.7 x spreadScore + 0.3 x yieldScore<br />spreadScore = (BAA10Y - 1) / 4 x 100<br />yieldScore = (DGS3MO - 0.5) / 5 x 100</div>}
          </div>

          <div className="relative lg:border-l lg:border-white/10 lg:pl-12">
            <div className="space-y-2">
              {steps.map((step, index) => <div key={step.number} className="group relative grid grid-cols-[2.25rem_1fr] gap-5 rounded-2xl px-0 py-7 sm:grid-cols-[2.25rem_1fr_auto] sm:items-center sm:gap-8 sm:px-6 sm:py-8 sm:hover:bg-white/[0.035]">
                <div className="relative z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#0a0a09] font-mono text-[10px] text-stone-400">{step.number}</div>
                <div><h3 className="text-lg font-medium text-stone-100">{step.title}</h3><p className="mt-1 max-w-xl text-sm leading-6 text-stone-500">{step.detail}</p></div>
                <ArrowRight className="hidden h-4 w-4 text-stone-600 transition-transform group-hover:translate-x-1 group-hover:text-stone-200 sm:block" />
                {index < steps.length - 1 && <ArrowDown className="absolute bottom-[-0.45rem] left-[0.92rem] z-20 h-3 w-3 text-stone-600 sm:hidden" />}
              </div>)}
            </div>
          </div>
        </div>

        <div className="mt-20 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2">
          <div className="bg-[#10100f] p-7 sm:p-9"><LockKeyhole className="h-5 w-5 text-stone-300" /><h3 className="mt-7 text-base font-medium text-stone-100">Bounded authority</h3><p className="mt-3 max-w-md text-sm leading-6 text-stone-500">The keeper can propose a valid update, but it cannot bypass thresholds, replay stale messages, or redirect vault funds.</p></div>
          <div className="bg-[#10100f] p-7 sm:p-9"><FileCheck2 className="h-5 w-5 text-stone-300" /><h3 className="mt-7 text-base font-medium text-stone-100">Permanent evidence</h3><p className="mt-3 max-w-md text-sm leading-6 text-stone-500">The evidence hash is anchored in the RiskDecision event, giving every automated action a durable proof trail.</p><div className="mt-6 flex items-center gap-2 text-xs text-stone-300"><Check className="h-3.5 w-3.5" /> Verifiable on BOT Chain explorer</div></div>
        </div>
      </div>
    </section>
  )
}
