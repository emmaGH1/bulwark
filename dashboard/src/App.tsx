import { useState, useCallback } from 'react'
import { useReadContract } from 'wagmi'
import { formatUnits, isAddress, type Address } from 'viem'
import { botMainnet, botTestnet } from '@/wagmi'
import { vaultAbi, oracleAbi, erc20Abi } from '@/abis'
import { Navbar } from '@/components/Navbar'
import { HeroSection } from '@/components/HeroSection'
import { LiveVaultTerminal } from '@/components/LiveVaultTerminal'
import { StressTestSandbox } from '@/components/StressTestSandbox'
import { DecisionLog, type DecisionRecord } from '@/components/DecisionLog'
import { ArchitectureSection } from '@/components/ArchitectureSection'
import { ExternalLink, Github } from 'lucide-react'
import logoDark from '../assets/logo-dark.jpg'

export default function App() {
  const activeChain = import.meta.env.VITE_BOT_NETWORK === 'mainnet' ? botMainnet : botTestnet
  const explorer = activeChain.blockExplorers.default.url

  const vaultAddress = (import.meta.env.VITE_VAULT_ADDRESS || '') as Address
  const oracleAddress = (import.meta.env.VITE_ORACLE_ADDRESS || '') as Address
  const assetAddressEnv = (import.meta.env.VITE_ASSET_ADDRESS || '') as Address

  const vaultEnabled = isAddress(vaultAddress)
  const oracleEnabled = isAddress(oracleAddress)

  const [latestDecisions, setLatestDecisions] = useState<DecisionRecord[]>([])

  const handleDecisionsUpdate = useCallback((decisions: DecisionRecord[]) => {
    setLatestDecisions(decisions)
  }, [])

  // Read oracle de-risk status
  const { data: deRisked } = useReadContract({
    address: oracleAddress,
    abi: oracleAbi,
    functionName: 'deRisked',
    query: { enabled: oracleEnabled },
  })

  // Read vault total assets
  const { data: totalAssets } = useReadContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: 'totalAssets',
    query: { enabled: vaultEnabled },
  })

  const { data: vaultAssetAddress } = useReadContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: 'asset',
    query: { enabled: vaultEnabled },
  })

  const assetAddress = isAddress(assetAddressEnv)
    ? assetAddressEnv
    : (vaultAssetAddress || '0x') as Address

  const { data: assetDecimals } = useReadContract({
    address: assetAddress,
    abi: erc20Abi,
    functionName: 'decimals',
    query: { enabled: isAddress(assetAddress) },
  })

  const { data: assetSymbol } = useReadContract({
    address: assetAddress,
    abi: erc20Abi,
    functionName: 'symbol',
    query: { enabled: isAddress(assetAddress) },
  })

  const decimals = assetDecimals ?? 18
  const stableSymbol = assetSymbol ?? 'BUSD'

  const formattedTotalAssets =
    totalAssets !== undefined
      ? Number(formatUnits(totalAssets, decimals)).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : '1,000.00'

  // Latest score from decisions event or default
  const latestScore = latestDecisions[0]?.score ?? (deRisked ? 75 : 27)

  const handleScrollTo = (id: string) => {
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-white/20 selection:text-white">

      {/* Sticky Telemetry Navbar */}
      <Navbar onNavigate={handleScrollTo} />

      {/* Main Experience Flow */}
      <main className="flex-1">

        {/* Cinematic Hero Section */}
        <HeroSection
          currentScore={latestScore}
          isDeRisked={Boolean(deRisked)}
          totalAssetsFormatted={formattedTotalAssets}
          stableSymbol={stableSymbol}
          onScrollTo={handleScrollTo}
        />

        {/* Live Vault Terminal (TIER 1) */}
        <LiveVaultTerminal />

        {/* Stress Test Sandbox (TIER 2) */}
        <StressTestSandbox />

        {/* Immutable Decision Log (TIER 3) */}
        <DecisionLog onDecisionsUpdate={handleDecisionsUpdate} />

        {/* Architecture & Security Deep Dive */}
        <ArchitectureSection />

      </main>

      <footer className="border-t border-white/10 bg-[#0a0a09] py-8 sm:py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-start">

            <div className="flex items-center gap-3">
              <span className="logo-wordmark logo-wordmark-footer mb-3" aria-hidden="true"><img src={logoDark} alt="" /></span>
            </div>

             <div className="flex flex-wrap items-center gap-5 text-xs text-stone-400 md:justify-end">
              <a
                href={`${explorer}/address/${vaultAddress}`}
                target="_blank"
                rel="noreferrer"
                 className="hover:text-stone-100 flex items-center gap-1 transition-colors"
              >
                <span>Explorer Contract</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://github.com/emmaGH1/bulwark"
                target="_blank"
                rel="noreferrer"
                 className="hover:text-stone-100 flex items-center gap-1 transition-colors"
              >
                <Github className="h-3.5 w-3.5" />
                <span>GitHub Repository</span>
              </a>
              <a href="https://www.botchain.ai/" target="_blank" rel="noreferrer" className="hover:text-stone-100 flex items-center gap-1 transition-colors">
                <span>BOT Chain</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <a href="https://dev-docs.botchain.ai/" target="_blank" rel="noreferrer" className="hover:text-stone-100 flex items-center gap-1 transition-colors">
                <span>Developer Docs</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

           </div>

            <div className="col-span-full grid gap-6 border-t border-white/10 pt-8 sm:grid-cols-[1fr_auto] sm:items-end">
             <div className="max-w-2xl">
               <p className="text-[11px] uppercase tracking-[0.22em] text-stone-500">The decision layer for tokenized assets</p>
               <h2 className="mt-4 font-serif text-4xl leading-[0.95] tracking-[-0.04em] text-stone-100 sm:text-6xl">Make risk <em className="text-stone-400">enforceable.</em></h2>
               <p className="mt-4 max-w-xl text-sm leading-6 text-stone-400">See how a signed macro decision becomes a verifiable vault action on-chain.</p>
               <div className="mt-6 flex flex-wrap gap-3">
                 <button onClick={() => document.getElementById('live-vault')?.scrollIntoView({ behavior: 'smooth' })} className="inline-flex h-12 items-center gap-2 rounded-full bg-stone-100 px-6 text-sm font-medium text-stone-950 hover:bg-white">View live risk <ExternalLink className="h-4 w-4" /></button>
                 <a href="https://github.com/emmaGH1/bulwark" target="_blank" rel="noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full border border-white/15 px-6 text-sm text-stone-200 hover:bg-white/10">Read the repository <Github className="h-4 w-4" /></a>
               </div>
             </div>
           </div>

            <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-4 text-[11px] text-stone-600 sm:flex-row sm:items-center sm:justify-between">
               <span>&copy; {new Date().getFullYear()} Bulwark Risk Engine</span>
               <span>AI proposes. Code disposes.</span>
           </div>
        </div>
      </footer>

    </div>
  )
}
