import { useEffect, useMemo, useState } from 'react'
import {
  useAccount,
  useConnect,
  useDisconnect,
  useChainId,
  useReadContract,
  useWriteContract,
  useWatchContractEvent,
  usePublicClient,
  useSwitchChain,
} from 'wagmi'
import {
  formatUnits,
  parseUnits,
  isAddress,
  type Address,
  parseAbiItem,
} from 'viem'
import { botTestnet, botMainnet } from './wagmi'
import { vaultAbi, oracleAbi, erc20Abi } from './abis'

type Decision = {
  score: number
  evidenceHash: string
  blobVersionedHash: string
  deRisked: boolean
  timestamp: number
  txHash: string
}

const DE_RISK = 70
const RE_RISK = 50

function shortAddr(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`
}

function shortHash(hash: string) {
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`
}

function fmtDate(ts: number) {
  return new Date(ts * 1000).toLocaleString()
}

function Gauge({ score }: { score: number }) {
  const clamped = Math.min(100, Math.max(0, score))
  const angle = -90 + (clamped / 100) * 180

  const arcPath = (start: number, end: number) => {
    const r = 88
    const toRad = (deg: number) => (Math.PI / 180) * deg
    const x1 = 100 + r * Math.cos(toRad(start))
    const y1 = 100 + r * Math.sin(toRad(start))
    const x2 = 100 + r * Math.cos(toRad(end))
    const y2 = 100 + r * Math.sin(toRad(end))
    const largeArc = end - start > 180 ? 1 : 0
    return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`
  }

  return (
    <div className="relative flex flex-col items-center">
      <svg width="220" height="130" viewBox="0 0 200 130" className="overflow-visible">
        <path d={arcPath(-90, 0)} className="gauge-band-green" />
        <path d={arcPath(0, 36)} className="gauge-band-amber" />
        <path d={arcPath(36, 90)} className="gauge-band-red" />
        <line x1="100" y1="100" x2="100" y2="20" className="gauge-needle" style={{ transform: `rotate(${angle}deg)` }} stroke="#e8eef6" strokeWidth="3" strokeLinecap="round" />
        <circle cx="100" cy="100" r="5" fill="#e8eef6" />
        <text x="20" y="120" fill="#8b9db8" fontSize="10" fontFamily="IBM Plex Mono, monospace">0</text>
        <text x="90" y="28" fill="#8b9db8" fontSize="10" fontFamily="IBM Plex Mono, monospace">50</text>
        <text x="175" y="120" fill="#8b9db8" fontSize="10" fontFamily="IBM Plex Mono, monospace">100</text>
      </svg>
      <div className="absolute bottom-0 text-4xl font-mono font-medium tracking-tight text-white">{score}</div>
    </div>
  )
}

export default function App() {
  const activeChain = import.meta.env.VITE_BOT_NETWORK === 'mainnet' ? botMainnet : botTestnet
  const explorer = activeChain.blockExplorers.default.url

  const vaultAddress = (import.meta.env.VITE_VAULT_ADDRESS || '') as Address
  const oracleAddress = (import.meta.env.VITE_ORACLE_ADDRESS || '') as Address
  const assetAddressEnv = (import.meta.env.VITE_ASSET_ADDRESS || '') as Address
  const riskyAddressEnv = (import.meta.env.VITE_RISKY_ADDRESS || '') as Address

  const configured =
    isAddress(vaultAddress) &&
    isAddress(oracleAddress) &&
    (isAddress(assetAddressEnv) || isAddress(riskyAddressEnv))

  const { address, isConnected } = useAccount()
  const chainId = useChainId()
  const { connect, connectors, isPending: connectPending } = useConnect()
  const { disconnect } = useDisconnect()
  const { switchChain, isPending: switchPending } = useSwitchChain()

  const onCorrectChain = chainId === activeChain.id

  const [amount, setAmount] = useState('')
  const [tab, setTab] = useState<'deposit' | 'withdraw'>('deposit')
  const [decisions, setDecisions] = useState<Decision[]>([])

  const publicClient = usePublicClient({ chainId: activeChain.id })

  const oracleEnabled = isAddress(oracleAddress)
  const vaultEnabled = isAddress(vaultAddress)

  const { data: deRisked } = useReadContract({
    address: oracleAddress,
    abi: oracleAbi,
    functionName: 'deRisked',
    query: { enabled: oracleEnabled },
  })
  const { data: lastRebalanceAt } = useReadContract({
    address: oracleAddress,
    abi: oracleAbi,
    functionName: 'lastRebalanceAt',
    query: { enabled: oracleEnabled },
  })
  const { data: lastNonce } = useReadContract({
    address: oracleAddress,
    abi: oracleAbi,
    functionName: 'lastNonce',
    query: { enabled: oracleEnabled },
  })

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
  const { data: vaultRiskyAddress } = useReadContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: 'riskyToken',
    query: { enabled: vaultEnabled },
  })

  const assetAddress = isAddress(assetAddressEnv)
    ? assetAddressEnv
    : vaultAssetAddress || '0x'
  const riskyAddress = isAddress(riskyAddressEnv)
    ? riskyAddressEnv
    : vaultRiskyAddress || '0x'

  const tokensEnabled = isAddress(assetAddress) && isAddress(riskyAddress)

  const { data: assetDecimals } = useReadContract({
    address: assetAddress,
    abi: erc20Abi,
    functionName: 'decimals',
    query: { enabled: tokensEnabled },
  })
  const { data: assetSymbol } = useReadContract({
    address: assetAddress,
    abi: erc20Abi,
    functionName: 'symbol',
    query: { enabled: tokensEnabled },
  })
  const { data: riskySymbol } = useReadContract({
    address: riskyAddress,
    abi: erc20Abi,
    functionName: 'symbol',
    query: { enabled: tokensEnabled },
  })

  const decimals = assetDecimals ?? 18
  const stableSymbol = assetSymbol ?? 'BUSD'
  const bondSymbol = riskySymbol ?? 'TBOND'

  const { data: stableBalance } = useReadContract({
    address: assetAddress,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [vaultAddress],
    query: { enabled: tokensEnabled },
  })
  const { data: riskyBalance } = useReadContract({
    address: riskyAddress,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [vaultAddress],
    query: { enabled: tokensEnabled },
  })

  const { data: userShares } = useReadContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: 'balanceOf',
    args: [address || '0x'],
    query: { enabled: vaultEnabled && !!address },
  })
  const { data: userAssets } = useReadContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: 'convertToAssets',
    args: [userShares || 0n],
    query: { enabled: vaultEnabled && userShares !== undefined },
  })
  const { data: walletAssetBalance } = useReadContract({
    address: assetAddress,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [address || '0x'],
    query: { enabled: tokensEnabled && !!address },
  })
  const { data: allowance } = useReadContract({
    address: assetAddress,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [address || '0x', vaultAddress],
    query: { enabled: tokensEnabled && !!address },
  })

  const { writeContract: writeApprove, isPending: approvePending } = useWriteContract()
  const { writeContract: writeDeposit, isPending: depositPending } = useWriteContract()
  const { writeContract: writeWithdraw, isPending: withdrawPending } = useWriteContract()

  useWatchContractEvent({
    address: oracleEnabled ? oracleAddress : undefined,
    abi: oracleAbi,
    eventName: 'RiskDecision',
    onLogs(logs) {
      const next = logs.map((log) => ({
        score: Number(log.args.score),
        evidenceHash: String(log.args.evidenceHash),
        blobVersionedHash: String(log.args.blobVersionedHash),
        deRisked: Boolean(log.args.deRisked),
        timestamp: Number(log.args.timestamp),
        txHash: log.transactionHash,
      }))
      setDecisions((prev) => {
        const byTx = new Map<string, Decision>([
          ...prev.map((d) => [d.txHash, d] as const),
          ...next.map((d) => [d.txHash, d] as const),
        ])
        return Array.from(byTx.values()).sort((a, b) => b.timestamp - a.timestamp)
      })
    },
  })

  useEffect(() => {
    if (!oracleEnabled || !publicClient) return
    publicClient
      .getLogs({
        address: oracleAddress,
        event: parseAbiItem(
          'event RiskDecision(uint8 indexed score, bytes32 indexed evidenceHash, bytes32 blobVersionedHash, bool deRisked, uint64 timestamp)'
        ),
        fromBlock: 0n,
        toBlock: 'latest',
      })
      .then((logs) => {
        const rows = logs.map((log) => ({
          score: Number(log.args.score),
          evidenceHash: String(log.args.evidenceHash),
          blobVersionedHash: String(log.args.blobVersionedHash),
          deRisked: Boolean(log.args.deRisked),
          timestamp: Number(log.args.timestamp),
          txHash: log.transactionHash,
        }))
        setDecisions(rows.sort((a, b) => b.timestamp - a.timestamp))
      })
      .catch(() => {
        // Fail silently; live events still stream.
      })
  }, [publicClient, oracleAddress, oracleEnabled])

  const latest = decisions[0]
  const score = latest?.score ?? 0

  const stableTotal = totalAssets ?? 0n
  const stableReserve = stableBalance ?? 0n
  const riskyReserve = riskyBalance ?? 0n

  const stablePct =
    stableTotal > 0n
      ? Number((stableReserve * 10000n) / stableTotal) / 100
      : 0
  const riskyPct =
    stableTotal > 0n
      ? Number((riskyReserve * 10000n) / stableTotal) / 100
      : 0

  const parsedAmount = useMemo(() => {
    if (!amount || Number.isNaN(Number(amount))) return 0n
    try {
      return parseUnits(amount, decimals)
    } catch {
      return 0n
    }
  }, [amount, decimals])

  const needsApproval =
    tab === 'deposit' &&
    parsedAmount > 0n &&
    (allowance === undefined || allowance < parsedAmount)

  const canSubmit =
    isConnected &&
    onCorrectChain &&
    parsedAmount > 0n &&
    (tab === 'withdraw' || !needsApproval)

  function handleApprove() {
    if (!parsedAmount) return
    writeApprove({
      address: assetAddress,
      abi: erc20Abi,
      functionName: 'approve',
      args: [vaultAddress, parsedAmount],
    })
  }

  function handleDeposit() {
    if (!address || !parsedAmount) return
    writeDeposit({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: 'deposit',
      args: [parsedAmount, address],
    })
  }

  function handleWithdraw() {
    if (!address || !parsedAmount) return
    writeWithdraw({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: 'withdraw',
      args: [parsedAmount, address, address],
    })
  }

  const statusColor = deRisked ? 'text-safe' : 'text-danger'
  const statusLabel = deRisked ? 'De-risked' : 'Risk-on'

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-panel">
        <div className="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-9 w-9 rounded-md bg-gradient-to-br from-bot to-cyan-500 flex items-center justify-center font-bold text-white">B</div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Bulwark</h1>
              <p className="text-xs text-muted">AI risk-keeper vault for tokenized RWAs</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-mono text-muted">
              <span className={`h-2 w-2 rounded-full ${onCorrectChain ? 'bg-safe' : 'bg-danger'}`} />
              {activeChain.name}
            </div>
            {!isConnected ? (
              <button
                onClick={() => connect({ connector: connectors[0] })}
                disabled={connectPending}
                className="rounded-md bg-bot px-4 py-2 text-sm font-medium text-white hover:bg-blue-600 disabled:opacity-50 transition-colors"
              >
                {connectPending ? 'Connecting…' : 'Connect wallet'}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs font-mono text-muted">{shortAddr(address || '')}</span>
                <button
                  onClick={() => disconnect()}
                  className="rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-muted hover:text-white transition-colors"
                >
                  Disconnect
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {!configured && (
          <div className="mb-6 rounded-md border border-caution/30 bg-caution/10 px-4 py-3 text-sm text-caution">
            Contract addresses are not configured. Set VITE_VAULT_ADDRESS, VITE_ORACLE_ADDRESS, VITE_ASSET_ADDRESS, and VITE_RISKY_ADDRESS in dashboard/.env.
          </div>
        )}

        {isConnected && !onCorrectChain && (
          <div className="mb-6 rounded-md border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger flex items-center justify-between">
            <span>Your wallet is on the wrong network. Switch to {activeChain.name} to use the vault.</span>
            <button
              onClick={() => switchChain({ chainId: activeChain.id })}
              disabled={switchPending}
              className="rounded-md bg-danger px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600 disabled:opacity-50"
            >
              {switchPending ? 'Switching…' : 'Switch network'}
            </button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <section className="lg:col-span-4 rounded-xl border border-border bg-panel p-6 animate-fade-in">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">Risk gauge</h2>
            <Gauge score={score} />
            <div className="mt-6 flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-safe" />
                Safe &lt; {RE_RISK}
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Hysteresis {RE_RISK}–{DE_RISK}
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-danger" />
                De-risk ≥ {DE_RISK}
              </div>
            </div>
            <div className="mt-6 rounded-lg border border-border bg-surface p-4">
              <div className="text-xs text-muted uppercase tracking-wider">Current status</div>
              <div className={`mt-1 text-2xl font-semibold ${statusColor}`}>{configured ? statusLabel : '—'}</div>
              <div className="mt-2 text-xs font-mono text-muted">
                Last rebalance: {lastRebalanceAt && Number(lastRebalanceAt) > 0 ? fmtDate(Number(lastRebalanceAt)) : 'Never'}
              </div>
              <div className="text-xs font-mono text-muted">Oracle nonce: {lastNonce?.toString() ?? '—'}</div>
            </div>
          </section>

          <section className="lg:col-span-8 rounded-xl border border-border bg-panel p-6 animate-fade-in">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">Vault stats</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-surface p-4">
                <div className="text-xs text-muted uppercase tracking-wider">Total assets</div>
                <div className="mt-1 text-2xl font-mono font-medium text-white">
                  {totalAssets !== undefined ? formatUnits(totalAssets, decimals) : '—'} {stableSymbol}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-4">
                <div className="text-xs text-muted uppercase tracking-wider">Stable reserve</div>
                <div className="mt-1 text-xl font-mono font-medium text-safe">
                  {stableBalance !== undefined ? formatUnits(stableBalance, decimals) : '—'} {stableSymbol}
                </div>
                <div className="mt-1 text-xs text-muted">{stablePct.toFixed(1)}%</div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-4">
                <div className="text-xs text-muted uppercase tracking-wider">Risky reserve</div>
                <div className="mt-1 text-xl font-mono font-medium text-danger">
                  {riskyBalance !== undefined ? formatUnits(riskyBalance, decimals) : '—'} {bondSymbol}
                </div>
                <div className="mt-1 text-xs text-muted">{riskyPct.toFixed(1)}%</div>
              </div>
            </div>

            {isConnected && (
              <div className="mt-4 rounded-lg border border-border bg-surface p-4">
                <div className="text-xs text-muted uppercase tracking-wider">Your position</div>
                <div className="mt-1 flex flex-wrap gap-6 text-sm">
                  <span className="font-mono text-white">Shares: {userShares !== undefined ? formatUnits(userShares, decimals) : '—'}</span>
                  <span className="font-mono text-white">Value: {userAssets !== undefined ? formatUnits(userAssets, decimals) : '—'} {stableSymbol}</span>
                  <span className="font-mono text-muted">Wallet: {walletAssetBalance !== undefined ? formatUnits(walletAssetBalance, decimals) : '—'} {stableSymbol}</span>
                </div>
              </div>
            )}

            <div className="mt-6 rounded-lg border border-border bg-surface p-4">
              <div className="flex gap-4 border-b border-border pb-3 mb-4">
                <button
                  onClick={() => setTab('deposit')}
                  className={`text-sm font-medium ${tab === 'deposit' ? 'text-white' : 'text-muted hover:text-white'}`}
                >
                  Deposit
                </button>
                <button
                  onClick={() => setTab('withdraw')}
                  className={`text-sm font-medium ${tab === 'withdraw' ? 'text-white' : 'text-muted hover:text-white'}`}
                >
                  Withdraw
                </button>
              </div>
              <label className="block text-xs text-muted uppercase tracking-wider">Amount ({stableSymbol})</label>
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => {
                  const v = e.target.value
                  if (/^\d*\.?\d*$/.test(v)) setAmount(v)
                }}
                placeholder="0.00"
                disabled={!isConnected || !onCorrectChain}
                className="mt-2 w-full rounded-md border border-border bg-panel px-3 py-2 font-mono text-white placeholder-muted focus:border-bot focus:outline-none disabled:opacity-50"
              />
              <div className="mt-4 flex gap-3">
                {tab === 'deposit' && needsApproval && (
                  <button
                    onClick={handleApprove}
                    disabled={!isConnected || !onCorrectChain || approvePending || parsedAmount === 0n}
                    className="rounded-md border border-caution/50 bg-caution/10 px-4 py-2 text-sm font-medium text-caution hover:bg-caution/20 disabled:opacity-50 transition-colors"
                  >
                    {approvePending ? 'Approving…' : `Approve ${stableSymbol}`}
                  </button>
                )}
                <button
                  onClick={tab === 'deposit' ? handleDeposit : handleWithdraw}
                  disabled={!canSubmit || depositPending || withdrawPending}
                  className="rounded-md bg-bot px-5 py-2 text-sm font-medium text-white hover:bg-blue-600 disabled:opacity-50 transition-colors"
                >
                  {tab === 'deposit'
                    ? depositPending
                      ? 'Depositing…'
                      : 'Deposit'
                    : withdrawPending
                    ? 'Withdrawing…'
                    : 'Withdraw'}
                </button>
              </div>
              {!isConnected && (
                <p className="mt-3 text-xs text-muted">Connect your wallet to deposit or withdraw.</p>
              )}
            </div>
          </section>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-border bg-panel p-6 animate-fade-in">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">Decision log</h2>
            {decisions.length === 0 ? (
              <p className="text-sm text-muted">No RiskDecision events found yet.</p>
            ) : (
              <div className="max-h-80 overflow-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface text-xs uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-4 py-2">Time</th>
                      <th className="px-4 py-2">Score</th>
                      <th className="px-4 py-2">Evidence</th>
                      <th className="px-4 py-2">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {decisions.map((d) => (
                      <tr key={d.txHash} className="hover:bg-surface/50 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs text-muted">{fmtDate(d.timestamp)}</td>
                        <td className="px-4 py-3 font-mono font-medium">{d.score}</td>
                        <td className="px-4 py-3 font-mono text-xs">
                          <a
                            href={`${explorer}/tx/${d.txHash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-bot hover:underline"
                          >
                            {shortHash(d.evidenceHash)}
                          </a>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${
                              d.deRisked
                                ? 'bg-safe/10 text-safe'
                                : 'bg-danger/10 text-danger'
                            }`}
                          >
                            {d.deRisked ? 'De-risked' : 'Risk-on'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-panel p-6 animate-fade-in">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">Latest evidence</h2>
            {latest ? (
              <div className="space-y-3 text-sm">
                <div className="rounded-lg border border-border bg-surface p-3">
                  <div className="text-xs text-muted uppercase tracking-wider">Evidence hash (sha256)</div>
                  <div className="mt-1 break-all font-mono text-xs text-white">{latest.evidenceHash}</div>
                </div>
                <div className="rounded-lg border border-border bg-surface p-3">
                  <div className="text-xs text-muted uppercase tracking-wider">Blob versioned hash</div>
                  <div className="mt-1 break-all font-mono text-xs text-white">{latest.blobVersionedHash}</div>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  The evidence JSON referenced by this decision is archived off-chain and anchored by its sha256 hash. The blob hash links to the on-chain data availability record.
                </p>
                <a
                  href={`${explorer}/tx/${latest.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex text-xs font-medium text-bot hover:underline"
                >
                  View transaction on Blockscout →
                </a>
              </div>
            ) : (
              <p className="text-sm text-muted">No decisions recorded yet.</p>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
