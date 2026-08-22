import { ArrowDownRight, ArrowUpRight, Check, LockKeyhole } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DE_RISK_THRESHOLD, RE_RISK_THRESHOLD } from '@/lib/riskScore'

interface HeroSectionProps {
  currentScore?: number
  isDeRisked?: boolean
  totalAssetsFormatted?: string
  stableSymbol?: string
  onScrollTo: (id: string) => void
}

export function HeroSection({
  currentScore = 27,
  isDeRisked = false,
  totalAssetsFormatted = '1,000.00',
  stableSymbol = 'BUSD',
  onScrollTo,
}: HeroSectionProps) {
  const score = Math.min(100, Math.max(0, currentScore))
  const breached = score >= DE_RISK_THRESHOLD
  const holding = isDeRisked || breached
  const status = holding ? 'De-risked' : score >= RE_RISK_THRESHOLD ? 'Watch' : 'Risk-on'
  const statusColor = 'text-stone-100'
  const riskX = 60 + score * 4.8
  const riskY = 560 - score * 3.2

  return (
    <section id="hero" className="relative min-h-screen overflow-hidden border-b border-white/10 pt-[15svh]">
      <div className="mx-auto flex min-h-[85svh] max-w-7xl flex-col justify-center px-5 pb-8 pt-8 sm:px-8 lg:py-10">
        <div className="grid items-start gap-10 lg:grid-cols-[1.06fr_0.94fr] lg:gap-16">
          <div className="relative z-10 max-w-3xl">
            <p className="mb-6 text-[11px] uppercase tracking-[0.22em] text-stone-300">Verifiable risk control</p>
            <h1 className="font-serif text-[3rem] leading-[0.94] tracking-[-0.045em] text-stone-100 sm:text-7xl lg:text-[6.2rem]">
              When <em className="font-serif text-stone-400">risk moves,</em><br />
              <span className="whitespace-nowrap">your vault moves.</span>
            </h1>
            <p className="mt-7 max-w-xl text-base leading-7 text-stone-400 sm:text-lg">
              Bulwark turns macro signals into signed, inspectable decisions that smart contracts can enforce before uncertainty becomes exposure.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button onClick={() => onScrollTo('live-vault')} className="h-12 rounded-full bg-stone-100 px-6 text-sm font-medium text-stone-950 hover:bg-white">
                View live risk <ArrowDownRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" onClick={() => onScrollTo('architecture')} className="h-12 rounded-full border-white/20 bg-transparent px-6 text-sm text-stone-200 hover:bg-white/10 hover:text-white">
                See how it is verified <ArrowUpRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="relative mx-auto aspect-[0.92] w-[90%] max-w-[27rem] overflow-hidden rounded-[2rem] border border-white/15 bg-[#151514] shadow-2xl shadow-black/40 lg:aspect-[0.88] lg:w-[90%] lg:max-w-none lg:justify-self-end">
            <div className="hero-ether absolute inset-0" aria-hidden="true" />
            <svg viewBox="0 0 600 720" className="absolute inset-0 h-full w-full opacity-70" aria-hidden="true" preserveAspectRatio="none">
              <defs>
                <linearGradient id="riskLine" x1="0" x2="1">
                  <stop offset="0" stopColor="#777772" stopOpacity="0" />
                  <stop offset="0.5" stopColor="#deded7" stopOpacity="0.8" />
                  <stop offset="1" stopColor="#777772" stopOpacity="0" />
                </linearGradient>
                <filter id="softRisk"><feGaussianBlur stdDeviation="16" /></filter>
              </defs>
              <path d="M-20 420 C 100 260, 190 550, 320 370 S 510 270, 640 410" fill="none" stroke="#f1f1eb" strokeOpacity=".16" strokeWidth="90" filter="url(#softRisk)" />
              <path d="M-20 420 C 100 260, 190 550, 320 370 S 510 270, 640 410" fill="none" stroke="url(#riskLine)" strokeWidth="1.5" />
               <path d="M60 500 C 135 465, 185 525, 255 460 S 370 400, 450 350 S 510 315, 540 280" fill="none" stroke="#bdbdb7" strokeOpacity=".22" strokeWidth="1" />
               <path d="M60 500 C 135 465, 185 525, 255 460 S 370 400, 450 350 S 510 315, 540 280" fill="none" stroke="#f1f1eb" strokeOpacity=".5" strokeWidth="1.5" strokeDasharray="4 10" className="risk-trend" />
               <line x1="60" x2="540" y1={560 - DE_RISK_THRESHOLD * 3.2} y2={560 - DE_RISK_THRESHOLD * 3.2} stroke="#e8e8e1" strokeOpacity=".3" strokeDasharray="3 7" />
               <circle cx={riskX} cy={riskY} r="5" fill="#f2f2ec" />
               <circle cx={riskX} cy={riskY} r="14" fill="none" stroke="#f2f2ec" strokeOpacity=".22" />
            </svg>
             <div className="absolute inset-x-6 top-7 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-stone-300"><span>Risk field</span><span>Policy threshold 70</span></div>
            <div className="absolute inset-x-5 bottom-5 rounded-2xl border border-white/20 bg-black/55 p-5 backdrop-blur-xl sm:inset-x-7 sm:bottom-7">
              <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
                <div>
                   <p className="text-[10px] uppercase tracking-[0.2em] text-stone-300">Current risk state</p>
                  <p className={`mt-2 text-2xl font-medium ${statusColor}`}>{status}</p>
                </div>
                <div className="text-right">
                  <p className="text-5xl font-light tracking-[-0.06em] text-stone-100">{score}</p>
                   <p className="text-[10px] uppercase tracking-[0.18em] text-stone-300">/ 100 score</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
                 <div><p className="text-stone-300">Vault posture</p><p className="mt-1 text-stone-200">{holding ? `100% ${stableSymbol}` : '70% TBOND / 30% BUSD'}</p></div>
                 <div><p className="text-stone-300">Total assets</p><p className="mt-1 text-stone-200">{totalAssetsFormatted} {stableSymbol}</p></div>
              </div>
               <div className="mt-5 flex items-center gap-2 text-[11px] text-stone-300"><Check className="h-3.5 w-3.5 text-stone-200" /> Evidence verified on-chain <LockKeyhole className="ml-auto h-3.5 w-3.5" aria-label="Evidence is locked by the on-chain policy" role="img" /></div>
            </div>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-2 border-t border-white/10 pt-5 text-[10px] uppercase tracking-[0.16em] text-stone-300 sm:grid-cols-4">
          <span>FRED signals</span><span>EIP-712 signed</span><span>SHA-256 evidence</span><span className="mt-3 sm:mt-0 sm:text-right">Code enforced</span>
        </div>
      </div>
    </section>
  )
}
