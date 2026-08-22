import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ExternalLink, Menu, X } from 'lucide-react'
import { useAccount, useChainId, useConnect, useDisconnect, useSwitchChain } from 'wagmi'
import { botMainnet, botTestnet } from '@/wagmi'
import { Button } from '@/components/ui/button'
import { formatAddress } from '@/lib/utils'
import logoDark from '../../assets/logo-dark.jpg'

interface NavbarProps { onNavigate?: (sectionId: string) => void }

export function Navbar({ onNavigate }: NavbarProps) {
  const [networkOpen, setNetworkOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [visible, setVisible] = useState(true)
  const lastScroll = useRef(0)
  const activeChain = import.meta.env.VITE_BOT_NETWORK === 'mainnet' ? botMainnet : botTestnet
  const chainId = useChainId()
  const { address, isConnected } = useAccount()
  const { connect, connectors, isPending } = useConnect()
  const { disconnect } = useDisconnect()
  const { switchChain } = useSwitchChain()
  const onCorrectChain = chainId === activeChain.id

  useEffect(() => {
    const onScroll = () => {
      const current = window.scrollY
      const hero = document.getElementById('hero')
      const heroStart = hero?.offsetTop ?? 0
      const heroHeight = hero?.offsetHeight ?? window.innerHeight
      const hidePoint = heroStart + heroHeight * 0.62
      setVisible(current < hidePoint || current < lastScroll.current)
      lastScroll.current = current
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const navigate = (id: string) => {
    onNavigate?.(id)
    setMobileOpen(false)
  }

  return (
    <header className={`fixed left-0 right-0 top-0 z-40 px-4 pt-4 transition-transform duration-300 sm:px-6 ${visible ? 'translate-y-0' : '-translate-y-[calc(100%+1rem)]'}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between rounded-full border border-white/15 bg-[#10100f]/90 px-3 py-2 shadow-xl shadow-black/20 backdrop-blur-xl">
        <button onClick={() => navigate('hero')} className="flex items-center gap-2 rounded-full px-2 py-1.5 text-stone-100" aria-label="Back to top">
          <span className="logo-wordmark" aria-hidden="true"><img src={logoDark} alt="" /></span>
        </button>
        <nav className="hidden items-center gap-1 md:flex">
          {[['live-vault', 'Live risk'], ['sandbox', 'Stress test'], ['decisions', 'Decisions'], ['architecture', 'How it works']].map(([id, label]) => (
             <button key={id} onClick={() => navigate(id)} className="rounded-full px-3 py-2 text-xs text-stone-300 transition-colors hover:bg-white/10 hover:text-stone-100">{label}</button>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <div className="relative hidden sm:block">
            <button onClick={() => setNetworkOpen(!networkOpen)} className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs text-stone-300 hover:bg-white/10" aria-expanded={networkOpen}>
              <span className={`h-1.5 w-1.5 rounded-full ${onCorrectChain ? 'bg-stone-200' : 'bg-rose-300'}`} /> {activeChain.name.replace('BOT Chain ', '')}<ChevronDown className="h-3 w-3" />
            </button>
            {networkOpen && <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-white/15 bg-[#171716] p-2 shadow-2xl">
              {[botMainnet, botTestnet].map((chain) => <button key={chain.id} onClick={() => { switchChain?.({ chainId: chain.id }); setNetworkOpen(false) }} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-stone-300 hover:bg-white/10"><span>{chain.name} ({chain.id})</span>{chainId === chain.id && <Check className="h-3 w-3 text-stone-200" />}</button>)}
               <a href={activeChain.blockExplorers.default.url} target="_blank" rel="noreferrer" className="mt-1 flex items-center justify-between border-t border-white/10 px-3 pt-2 text-xs text-stone-300 hover:text-stone-100">Explorer <ExternalLink className="h-3 w-3" /></a>
            </div>}
          </div>
          {!isConnected ? <Button size="sm" onClick={() => connect({ connector: connectors[0] })} disabled={isPending} className="rounded-full bg-stone-100 px-4 text-xs text-stone-950 hover:bg-white">{isPending ? 'Connecting...' : 'Connect wallet'}</Button> : <Button size="sm" variant="outline" onClick={() => disconnect()} className="rounded-full border-white/15 text-xs text-stone-200">{formatAddress(address || '', 4)}</Button>}
          <button className="rounded-full p-2 text-stone-400 hover:bg-white/10 md:hidden" onClick={() => setMobileOpen(!mobileOpen)} aria-label={mobileOpen ? 'Close menu' : 'Open menu'}>{mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}</button>
        </div>
      </div>
      {mobileOpen && <nav className="mx-auto mt-2 grid max-w-7xl gap-1 rounded-2xl border border-white/15 bg-[#171716] p-2 md:hidden">{[['live-vault', 'Live risk'], ['sandbox', 'Stress test'], ['decisions', 'Decisions'], ['architecture', 'How it works']].map(([id, label]) => <button key={id} onClick={() => navigate(id)} className="rounded-xl px-3 py-3 text-left text-sm text-stone-300 hover:bg-white/10">{label}</button>)}</nav>}
    </header>
  )
}
