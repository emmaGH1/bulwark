import { useState, useMemo, useEffect } from 'react'
import {
  useAccount,
  useChainId,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
  useSwitchChain,
} from 'wagmi'
import {
  formatUnits,
  parseUnits,
  isAddress,
  type Address,
} from 'viem'
import {
  Shield,
  ShieldCheck,
  ArrowDownToLine,
  ArrowUpFromLine,
  ExternalLink,
  Wallet,
  Clock,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import { botMainnet, botTestnet } from '@/wagmi'
import { vaultAbi, oracleAbi, erc20Abi } from '@/abis'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatAddress, formatTimestamp } from '@/lib/utils'

export function LiveVaultTerminal() {
  const activeChain = import.meta.env.VITE_BOT_NETWORK === 'mainnet' ? botMainnet : botTestnet
  const explorer = activeChain.blockExplorers.default.url

  const vaultAddress = (import.meta.env.VITE_VAULT_ADDRESS || '') as Address
  const oracleAddress = (import.meta.env.VITE_ORACLE_ADDRESS || '') as Address
  const assetAddressEnv = (import.meta.env.VITE_ASSET_ADDRESS || '') as Address
  const riskyAddressEnv = (import.meta.env.VITE_RISKY_ADDRESS || '') as Address

  const { address, isConnected } = useAccount()
  const chainId = useChainId()
  const { switchChain, isPending: switchPending } = useSwitchChain()

  const onCorrectChain = chainId === activeChain.id

  const [activeTab, setActiveTab] = useState<'deposit' | 'withdraw'>('deposit')
  const [inputAmount, setInputAmount] = useState('')

  const oracleEnabled = isAddress(oracleAddress)
  const vaultEnabled = isAddress(vaultAddress)

  // Contract Reads: Oracle
  const { data: deRisked, refetch: refetchOracle } = useReadContract({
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

  // Contract Reads: Vault
  const { data: totalAssets, refetch: refetchVaultAssets } = useReadContract({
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
    : (vaultAssetAddress || '0x') as Address

  const riskyAddress = isAddress(riskyAddressEnv)
    ? riskyAddressEnv
    : (vaultRiskyAddress || '0x') as Address

  const tokensEnabled = isAddress(assetAddress) && isAddress(riskyAddress)

  // Contract Reads: Token symbols & decimals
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

  // Vault token balances
  const { data: stableBalance, refetch: refetchStableBalance } = useReadContract({
    address: assetAddress,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [vaultAddress],
    query: { enabled: tokensEnabled && vaultEnabled },
  })

  const { data: riskyBalance, refetch: refetchRiskyBalance } = useReadContract({
    address: riskyAddress,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [vaultAddress],
    query: { enabled: tokensEnabled && vaultEnabled },
  })

  // User position & wallet balances
  const { data: userShares, refetch: refetchUserShares } = useReadContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: 'balanceOf',
    args: [address || '0x'],
    query: { enabled: vaultEnabled && !!address },
  })

  const { data: userAssets, refetch: refetchUserAssets } = useReadContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: 'convertToAssets',
    args: [userShares || 0n],
    query: { enabled: vaultEnabled && userShares !== undefined },
  })

  const { data: walletAssetBalance, refetch: refetchWalletBalance } = useReadContract({
    address: assetAddress,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [address || '0x'],
    query: { enabled: tokensEnabled && !!address },
  })

  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: assetAddress,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [address || '0x', vaultAddress],
    query: { enabled: tokensEnabled && !!address && vaultEnabled },
  })

  // Contract Writes
  const {
    writeContract: writeApprove,
    data: approveTxHash,
    isPending: approvePending,
  } = useWriteContract()

  const {
    writeContract: writeDeposit,
    data: depositTxHash,
    isPending: depositPending,
  } = useWriteContract()

  const {
    writeContract: writeWithdraw,
    data: withdrawTxHash,
    isPending: withdrawPending,
  } = useWriteContract()

  // Wait for Tx receipts to refresh balances
  const { isSuccess: approveSuccess } = useWaitForTransactionReceipt({
    hash: approveTxHash,
  })
  const { isSuccess: depositSuccess } = useWaitForTransactionReceipt({
    hash: depositTxHash,
  })
  const { isSuccess: withdrawSuccess } = useWaitForTransactionReceipt({
    hash: withdrawTxHash,
  })

  useEffect(() => {
    if (approveSuccess || depositSuccess || withdrawSuccess) {
      refetchAllowance()
      refetchUserShares()
      refetchUserAssets()
      refetchWalletBalance()
      refetchVaultAssets()
      refetchStableBalance()
      refetchRiskyBalance()
      refetchOracle()
      if (depositSuccess || withdrawSuccess) {
        setInputAmount('')
      }
    }
  }, [
    approveSuccess,
    depositSuccess,
    withdrawSuccess,
    refetchAllowance,
    refetchUserShares,
    refetchUserAssets,
    refetchWalletBalance,
    refetchVaultAssets,
    refetchStableBalance,
    refetchRiskyBalance,
    refetchOracle,
  ])

  // Calculations
  const stableTotal = totalAssets ?? 0n
  const stableReserve = stableBalance ?? 0n
  const riskyReserve = riskyBalance ?? 0n

  const stablePct =
    stableTotal > 0n
      ? Number((stableReserve * 10000n) / stableTotal) / 100
      : (deRisked ? 100 : 30)

  const riskyPct =
    stableTotal > 0n
      ? Number((riskyReserve * 10000n) / stableTotal) / 100
      : (deRisked ? 0 : 70)

  const parsedAmount = useMemo(() => {
    if (!inputAmount || Number.isNaN(Number(inputAmount))) return 0n
    try {
      return parseUnits(inputAmount, decimals)
    } catch {
      return 0n
    }
  }, [inputAmount, decimals])

  const needsApproval =
    activeTab === 'deposit' &&
    parsedAmount > 0n &&
    (allowance === undefined || allowance < parsedAmount)

  const canSubmit =
    isConnected &&
    onCorrectChain &&
    parsedAmount > 0n &&
    (activeTab === 'withdraw' || !needsApproval)

  const handleQuickPercent = (pct: number) => {
    if (activeTab === 'deposit') {
      if (!walletAssetBalance) return
      const portion = (walletAssetBalance * BigInt(pct)) / 100n
      setInputAmount(formatUnits(portion, decimals))
    } else {
      if (!userAssets) return
      const portion = (userAssets * BigInt(pct)) / 100n
      setInputAmount(formatUnits(portion, decimals))
    }
  }

  const handleApprove = () => {
    if (!parsedAmount) return
    writeApprove({
      address: assetAddress,
      abi: erc20Abi,
      functionName: 'approve',
      args: [vaultAddress, parsedAmount],
    })
  }

  const handleDeposit = () => {
    if (!address || !parsedAmount) return
    writeDeposit({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: 'deposit',
      args: [parsedAmount, address],
    })
  }

  const handleWithdraw = () => {
    if (!address || !parsedAmount) return
    writeWithdraw({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: 'withdraw',
      args: [parsedAmount, address, address],
    })
  }

  return (
      <section id="live-vault" className="scroll-fade scroll-mt-8 border-t border-white/10 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl space-y-10 px-5 sm:px-8">

        {/* Terminal Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-serif text-4xl leading-none tracking-tight text-stone-100 sm:text-5xl">
                Live Vault Terminal
              </h2>
              <Badge variant="outline" className="text-[10px] uppercase tracking-[0.16em]">
                TIER 1 · ON-CHAIN
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              ERC-4626 standard yield vault backed by autonomous AI risk rebalancing on BOT Chain.
            </p>
          </div>

          {/* Explorer Links */}
          <div className="flex items-center gap-2 font-mono text-xs">
            <a
              href={`${explorer}/address/${vaultAddress}`}
              target="_blank"
              rel="noreferrer"
               className="flex items-center gap-1.5 rounded-full border border-white/15 bg-transparent px-3 py-1.5 text-stone-300 transition-colors hover:border-white/30 hover:text-white"
            >
              <span>Vault: {formatAddress(vaultAddress, 4)}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Network Switch Alert Banner */}
        {isConnected && !onCorrectChain && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-rose-950/30">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
              <span>
                Your wallet is connected to an unsupported network. Switch to{' '}
                <strong>{activeChain.name}</strong> to interact with the vault.
              </span>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => switchChain({ chainId: activeChain.id })}
              disabled={switchPending}
              className="font-mono text-xs whitespace-nowrap self-start sm:self-auto"
            >
              {switchPending ? 'Switching…' : `Switch to ${activeChain.name}`}
            </Button>
          </div>
        )}

        {/* Live Vault Overview Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

          {/* Total Assets */}
          <Card className="border-white/10 bg-white/[0.035]">
            <CardContent className="p-5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Total Vault TVL</div>
              <div className="mt-2 text-2xl font-bold font-mono text-white">
                {totalAssets !== undefined ? formatUnits(totalAssets, decimals) : '—'}{' '}
                <span className="text-sm font-normal text-slate-400">{stableSymbol}</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500 font-mono">
                ERC-4626 Total Backing
              </div>
            </CardContent>
          </Card>

          {/* Current Strategy State */}
          <Card className="border-white/10 bg-white/[0.035]">
            <CardContent className="p-5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Vault Protocol State</div>
              <div className="mt-2 flex items-center gap-2">
                {deRisked ? (
                  <Badge variant="safe" className="font-mono text-xs px-2.5 py-1">
                    <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                    DE-RISKED (100% BUSD)
                  </Badge>
                ) : (
                    <Badge variant="outline" className="font-mono text-xs px-2.5 py-1">
                    RISK-ON (70% TBOND)
                  </Badge>
                )}
              </div>
              <div className="mt-2 text-[11px] text-slate-500 font-mono">
                {deRisked ? 'Capital preserved in stables' : 'Earning tokenized RWA yield'}
              </div>
            </CardContent>
          </Card>

          {/* Last Rebalance Timestamp */}
          <Card className="border-white/10 bg-white/[0.035]">
            <CardContent className="p-5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Clock className="h-3 w-3 text-slate-500" />
                Last Rebalance Time
              </div>
              <div className="mt-2 text-base font-semibold font-mono text-slate-200">
                {lastRebalanceAt && Number(lastRebalanceAt) > 0
                  ? formatTimestamp(Number(lastRebalanceAt))
                  : 'Genesis (Risk-On)'}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 font-mono">
                Oracle Nonce: #{lastNonce?.toString() ?? '0'}
              </div>
            </CardContent>
          </Card>

          {/* Target Network */}
          <Card className="border-white/10 bg-white/[0.035]">
            <CardContent className="p-5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Target Chain</div>
              <div className="mt-2 flex items-center gap-2 text-base font-bold font-mono text-stone-200">
                <span className="h-2 w-2 rounded-full bg-stone-200" />
                {activeChain.name}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 font-mono">
                Chain ID: {activeChain.id}
              </div>
            </CardContent>
          </Card>

        </div>

        {/* Live Allocation Split Bar */}
        <Card className="border-slate-800 bg-slate-900/80 shadow-xl">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle className="text-base text-white">Live Vault Capital Allocation</CardTitle>
              <div className="flex items-center gap-4 text-xs font-mono">
                <span className="flex items-center gap-1.5 text-stone-200">
                  <span className="h-2 w-2 rounded-full bg-stone-200" />
                  {stableSymbol}: {stableBalance !== undefined ? formatUnits(stableBalance, decimals) : '—'} ({stablePct.toFixed(1)}%)
                </span>
                <span className="flex items-center gap-1.5 text-stone-400">
                  <span className="h-2 w-2 rounded-full bg-stone-500" />
                  {bondSymbol}: {riskyBalance !== undefined ? formatUnits(riskyBalance, decimals) : '—'} ({riskyPct.toFixed(1)}%)
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-7 w-full rounded-xl overflow-hidden flex bg-slate-950 border border-slate-800 p-0.5">
              <div
                className="bg-stone-300 flex items-center justify-center text-xs font-mono font-bold text-stone-950 transition-all duration-500 rounded-l-lg"
                style={{ width: `${Math.max(5, stablePct)}%` }}
              >
                {stablePct > 12 && `${stablePct.toFixed(0)}% ${stableSymbol}`}
              </div>
              <div
                className="bg-stone-700 flex items-center justify-center text-xs font-mono font-bold text-stone-100 transition-all duration-500 rounded-r-lg"
                style={{ width: `${Math.max(5, riskyPct)}%` }}
              >
                {riskyPct > 12 && `${riskyPct.toFixed(0)}% ${bondSymbol}`}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Interactive Deposit / Withdraw Terminal & Position View */}
        <div className="grid gap-6 lg:grid-cols-12">

          {/* Left: Action Form (Deposit / Withdraw) */}
          <div className="lg:col-span-7">
          <Card className="border-white/10 bg-white/[0.035] shadow-xl">
              <CardHeader className="pb-4">
                <CardTitle className="text-base text-white">Manage Vault Shares</CardTitle>
                <CardDescription>
                  Deposit {stableSymbol} to receive {stableSymbol} yield-bearing shares (bVLT), or withdraw back to {stableSymbol}.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">

                {/* Tabs */}
                <Tabs value={activeTab} onValueChange={(v: string) => {
                  setActiveTab(v as 'deposit' | 'withdraw')
                  setInputAmount('')
                }}>
                  <TabsList className="grid grid-cols-2 w-full">
                    <TabsTrigger value="deposit" className="flex items-center gap-2">
                      <ArrowDownToLine className="h-4 w-4" />
                      Deposit ({stableSymbol})
                    </TabsTrigger>
                    <TabsTrigger value="withdraw" className="flex items-center gap-2">
                      <ArrowUpFromLine className="h-4 w-4" />
                      Withdraw ({stableSymbol})
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                {/* Amount Input & Quick Fill */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                    <span>
                      {activeTab === 'deposit' ? 'Deposit Amount' : 'Withdraw Amount'}
                    </span>
                    <span>
                      Available:{' '}
                      <strong className="text-white">
                        {activeTab === 'deposit'
                          ? walletAssetBalance !== undefined
                            ? `${formatUnits(walletAssetBalance, decimals)} ${stableSymbol}`
                            : '0.00'
                          : userAssets !== undefined
                          ? `${formatUnits(userAssets, decimals)} ${stableSymbol}`
                          : '0.00'}
                      </strong>
                    </span>
                  </div>

                  <div className="relative">
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={inputAmount}
                      onChange={(e) => {
                        const val = e.target.value
                        if (/^\d*\.?\d*$/.test(val)) setInputAmount(val)
                      }}
                      placeholder="0.00"
                      disabled={!isConnected || !onCorrectChain}
                      className="pr-16 text-lg font-bold"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-slate-400 pointer-events-none">
                      {stableSymbol}
                    </div>
                  </div>

                  {/* Percentage Quick-Fill Pills */}
                  <div className="flex items-center gap-2 pt-1">
                    {[25, 50, 75, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => handleQuickPercent(pct)}
                        disabled={!isConnected || !onCorrectChain}
                        className="flex-1 rounded-md border border-slate-800 bg-slate-950/80 py-1 text-[11px] font-mono font-medium text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 transition-colors"
                      >
                        {pct === 100 ? 'MAX' : `${pct}%`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2-Step Deposit Buttons or Withdraw Button */}
                <div className="pt-2">
                  {activeTab === 'deposit' ? (
                    <div className="space-y-3">
                      {needsApproval ? (
                        <div className="space-y-2">
                          <div className="rounded-lg border border-amber-500/30 bg-amber-950/30 p-3 text-xs font-mono text-amber-300 flex items-center gap-2">
                            <span className="flex h-5 w-5 rounded-full bg-amber-500/20 text-amber-400 items-center justify-center font-bold text-[10px]">
                              1
                            </span>
                            <span>Step 1: Approve {stableSymbol} allowance before depositing.</span>
                          </div>
                          <Button
                            variant="amber"
                            size="lg"
                            onClick={handleApprove}
                            disabled={!isConnected || !onCorrectChain || approvePending || parsedAmount === 0n}
                            className="w-full font-mono text-sm"
                          >
                            {approvePending ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                Approving {stableSymbol}…
                              </>
                            ) : (
                              `Approve ${stableSymbol} Allowance`
                            )}
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="cyber"
                          size="lg"
                          onClick={handleDeposit}
                          disabled={!canSubmit || depositPending || parsedAmount === 0n}
                          className="w-full font-mono text-sm font-semibold shadow-lg shadow-blue-500/20"
                        >
                          {depositPending ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin mr-2" />
                              Minting bVLT Shares…
                            </>
                          ) : (
                            `Deposit ${inputAmount || '0.00'} ${stableSymbol} → Mint Shares`
                          )}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Button
                      variant="destructive"
                      size="lg"
                      onClick={handleWithdraw}
                      disabled={!canSubmit || withdrawPending || parsedAmount === 0n}
                      className="w-full font-mono text-sm font-semibold shadow-lg shadow-rose-500/20"
                    >
                      {withdrawPending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          Redeeming Shares…
                        </>
                      ) : (
                        `Withdraw ${inputAmount || '0.00'} ${stableSymbol}`
                      )}
                    </Button>
                  )}

                  {!isConnected && (
                    <p className="mt-3 text-center text-xs font-mono text-slate-500">
                      Connect wallet above to deposit or withdraw funds.
                    </p>
                  )}
                </div>

              </CardContent>
            </Card>
          </div>

          {/* Right: User Position Card & Contract Specs */}
          <div className="lg:col-span-5 space-y-6">

            {/* User Position */}
            <Card className="border-white/10 bg-white/[0.035] shadow-xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base text-white flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-stone-300" />
                  Your Vault Position
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {isConnected ? (
                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                      <span className="text-slate-400">bVLT Shares Owned:</span>
                      <span className="font-bold text-white text-sm">
                        {userShares !== undefined ? formatUnits(userShares, decimals) : '0.00'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                      <span className="text-slate-400">Asset Value ({stableSymbol}):</span>
                      <span className="font-bold text-stone-200 text-sm">
                        {userAssets !== undefined ? formatUnits(userAssets, decimals) : '0.00'} {stableSymbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                      <span className="text-slate-400">Wallet Balance ({stableSymbol}):</span>
                      <span className="font-medium text-slate-300">
                        {walletAssetBalance !== undefined ? formatUnits(walletAssetBalance, decimals) : '0.00'} {stableSymbol}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-xs font-mono text-slate-500">
                    Connect wallet to inspect your shares and live yield.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Smart Contract Architecture Addresses */}
            <Card className="border-white/10 bg-white/[0.035] shadow-xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-white flex items-center gap-2">
                  <Shield className="h-4 w-4 text-stone-300" />
                  Verified Contract Addresses
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 font-mono text-xs">

                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="text-slate-400">Vault (bVLT):</span>
                  <a
                    href={`${explorer}/address/${vaultAddress}`}
                    target="_blank"
                    rel="noreferrer"
                     className="text-stone-300 hover:text-white hover:underline flex items-center gap-1"
                  >
                    {formatAddress(vaultAddress, 4)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="text-slate-400">Risk Oracle:</span>
                  <a
                    href={`${explorer}/address/${oracleAddress}`}
                    target="_blank"
                    rel="noreferrer"
                     className="text-stone-300 hover:text-white hover:underline flex items-center gap-1"
                  >
                    {formatAddress(oracleAddress, 4)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="text-slate-400">Stable Asset ({stableSymbol}):</span>
                  <a
                    href={`${explorer}/address/${assetAddress}`}
                    target="_blank"
                    rel="noreferrer"
                     className="text-stone-300 hover:text-white hover:underline flex items-center gap-1"
                  >
                    {formatAddress(assetAddress, 4)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Risky Token ({bondSymbol}):</span>
                  <a
                    href={`${explorer}/address/${riskyAddress}`}
                    target="_blank"
                    rel="noreferrer"
                     className="text-stone-300 hover:text-white hover:underline flex items-center gap-1"
                  >
                    {formatAddress(riskyAddress, 4)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

              </CardContent>
            </Card>

          </div>

        </div>

      </div>
    </section>
  )
}
