import { useState, useEffect } from 'react'
import {
  usePublicClient,
  useWatchContractEvent,
} from 'wagmi'
import { parseAbiItem, isAddress, type Address } from 'viem'
import {
  History,
  ExternalLink,
  Search,
  FileSearch,
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  Code2,
  Cpu,
} from 'lucide-react'
import { botMainnet, botTestnet } from '@/wagmi'
import { oracleAbi } from '@/abis'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { formatAddress, formatHash, formatTimestamp } from '@/lib/utils'

export interface DecisionRecord {
  score: number
  evidenceHash: string
  blobVersionedHash: string
  deRisked: boolean
  timestamp: number
  txHash: string
}

export function DecisionLog({
  onDecisionsUpdate,
}: {
  onDecisionsUpdate?: (decisions: DecisionRecord[]) => void
}) {
  const activeChain = import.meta.env.VITE_BOT_NETWORK === 'mainnet' ? botMainnet : botTestnet
  const explorer = activeChain.blockExplorers.default.url
  const oracleAddress = (import.meta.env.VITE_ORACLE_ADDRESS || '') as Address
  const oracleEnabled = isAddress(oracleAddress)

  const [decisions, setDecisions] = useState<DecisionRecord[]>([])
  const [selectedDecision, setSelectedDecision] = useState<DecisionRecord | null>(null)
  const [copiedModalJson, setCopiedModalJson] = useState(false)
  const [filterQuery, setFilterQuery] = useState('')

  const publicClient = usePublicClient({ chainId: activeChain.id })

  // Listen to live events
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
        const byTx = new Map<string, DecisionRecord>([
          ...prev.map((d) => [d.txHash, d] as const),
          ...next.map((d) => [d.txHash, d] as const),
        ])
        const sorted = Array.from(byTx.values()).sort((a, b) => b.timestamp - a.timestamp)
        onDecisionsUpdate?.(sorted)
        return sorted
      })
    },
  })

  // Fetch initial history logs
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
        const sorted = rows.sort((a, b) => b.timestamp - a.timestamp)
        setDecisions(sorted)
        onDecisionsUpdate?.(sorted)
      })
      .catch(() => {
        // Fallback gracefully
      })
  }, [publicClient, oracleAddress, oracleEnabled, onDecisionsUpdate])

  const filteredDecisions = decisions.filter((d) => {
    if (!filterQuery) return true
    const q = filterQuery.toLowerCase()
    return (
      d.score.toString().includes(q) ||
      d.evidenceHash.toLowerCase().includes(q) ||
      d.txHash.toLowerCase().includes(q) ||
      (d.deRisked ? 'de-risked' : 'risk-on').includes(q)
    )
  })

  const getScoreBadge = (score: number) => {
    if (score >= 70) {
      return (
        <span className="inline-flex items-center rounded-md bg-rose-950/60 border border-rose-500/40 px-2 py-0.5 font-mono text-xs font-bold text-rose-400">
          {score} / 100
        </span>
      )
    }
    if (score >= 50) {
      return (
        <span className="inline-flex items-center rounded-md bg-amber-950/60 border border-amber-500/40 px-2 py-0.5 font-mono text-xs font-bold text-amber-400">
          {score} / 100
        </span>
      )
    }
    return (
      <span className="inline-flex items-center rounded-md bg-white/[0.06] border border-white/15 px-2 py-0.5 font-mono text-xs font-bold text-stone-200">
        {score} / 100
      </span>
    )
  }

  const handleInspect = (decision: DecisionRecord) => {
    setSelectedDecision(decision)
  }

  const handleCopyModalPayload = () => {
    if (!selectedDecision) return
    const payload = {
      score: selectedDecision.score,
      timestamp: selectedDecision.timestamp,
      evidenceHash: selectedDecision.evidenceHash,
      blobVersionedHash: selectedDecision.blobVersionedHash,
      deRisked: selectedDecision.deRisked,
      transaction: `${explorer}/tx/${selectedDecision.txHash}`,
      model: 'bulwark-risk-v1',
      weights: { spread: 0.7, yield: 0.3 },
    }
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
    setCopiedModalJson(true)
    setTimeout(() => setCopiedModalJson(false), 2000)
  }

  return (
      <section id="decisions" className="scroll-fade scroll-mt-8 border-t border-white/10 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl space-y-10 px-5 sm:px-8">

        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-serif text-4xl leading-none tracking-tight text-stone-100 sm:text-5xl">
                Immutable Decision Log
              </h2>
              <Badge variant="secondary" className="font-mono text-xs">
                TIER 3 · ON-CHAIN TRAIL
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Verifiable cryptographic audit log of all risk updates and automated de-risk executions on BOT Chain.
            </p>
          </div>

          {/* Quick Filter */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter by hash, score, state…"
              className="w-full rounded-full border border-white/15 bg-transparent pl-9 pr-3 py-2 text-xs text-stone-200 placeholder-stone-600 focus:border-white/35 focus:outline-none"
            />
          </div>
        </div>

        {/* Decisions Table Card */}
        <Card className="overflow-hidden border-white/10 bg-white/[0.035] shadow-xl">
          <CardContent className="p-0">
            {filteredDecisions.length === 0 ? (
              <div className="p-12 text-center space-y-3 font-mono">
                <History className="h-10 w-10 text-slate-600 mx-auto" />
                <div className="text-sm text-slate-300 font-semibold">No RiskDecision Events Found</div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {decisions.length === 0
                    ? 'Awaiting off-chain keeper updates. Run the keeper agent to emit cryptographic risk decisions.'
                    : 'No decisions matched your search filter.'}
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Execution Time</TableHead>
                    <TableHead>Risk Score</TableHead>
                    <TableHead>Resulting State</TableHead>
                    <TableHead>Evidence Hash (SHA-256)</TableHead>
                    <TableHead>Tx Proof</TableHead>
                    <TableHead className="text-right">Evidence</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDecisions.map((d) => (
                    <TableRow key={d.txHash} className="hover:bg-slate-800/40">
                      <TableCell className="font-mono text-xs text-slate-300 whitespace-nowrap">
                        {formatTimestamp(d.timestamp)}
                      </TableCell>
                      <TableCell>{getScoreBadge(d.score)}</TableCell>
                      <TableCell>
                        {d.deRisked ? (
                          <Badge variant="safe" className="font-mono text-[11px]">
                            <ShieldCheck className="h-3 w-3 mr-1" />
                            De-risked
                          </Badge>
                        ) : (
                          <Badge variant="cyber" className="font-mono text-[11px]">
                            <ShieldAlert className="h-3 w-3 mr-1" />
                            Risk-on
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-400">
                        {formatHash(d.evidenceHash, 8, 6)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        <a
                          href={`${explorer}/tx/${d.txHash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-stone-300 hover:text-white hover:underline inline-flex items-center gap-1"
                        >
                          <span>{formatAddress(d.txHash, 4)}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => handleInspect(d)}
                          className="font-mono text-xs border-white/15 hover:border-white/35 hover:text-white"
                        >
                          <FileSearch className="h-3 w-3 mr-1" />
                          Inspect
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Evidence Inspector Modal */}
        <Dialog open={!!selectedDecision} onOpenChange={(open: boolean) => !open && setSelectedDecision(null)}>
          <DialogContent className="max-w-2xl bg-slate-950 border-slate-800 p-6">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg text-white">
                <Code2 className="h-5 w-5 text-stone-300" />
                Evidence Bundle &amp; Verification Inspector
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-400">
                Inspect the cryptographic payload anchored into the smart contract event.
              </DialogDescription>
            </DialogHeader>

            {selectedDecision && (
              <div className="space-y-4 pt-2">

                {/* Meta details */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                    <div className="text-[10px] text-slate-500 uppercase">Score</div>
                    <div className="mt-1 font-bold text-white text-sm">{selectedDecision.score} / 100</div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                    <div className="text-[10px] text-slate-500 uppercase">Action</div>
                    <div className="mt-1 font-bold text-stone-200 text-sm">
                      {selectedDecision.deRisked ? 'DE-RISK' : 'RE-RISK'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 col-span-2">
                    <div className="text-[10px] text-slate-500 uppercase">Timestamp</div>
                    <div className="mt-1 font-medium text-slate-200">
                      {formatTimestamp(selectedDecision.timestamp)}
                    </div>
                  </div>
                </div>

                {/* Evidence Hash (Canonical SHA-256) */}
                <div className="space-y-1 font-mono">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>SHA-256 Evidence Hash (Indexed in Contract Event)</span>
                    <a
                      href={`${explorer}/tx/${selectedDecision.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-stone-300 hover:text-white hover:underline flex items-center gap-1"
                    >
                      <span>Blockscout Tx</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2.5 text-xs text-stone-300 break-all select-all">
                    {selectedDecision.evidenceHash}
                  </div>
                </div>

                {/* Blob Versioned Hash */}
                <div className="space-y-1 font-mono">
                  <div className="text-[11px] text-slate-400">Blob Versioned Hash (EIP-4844 / Data Availability)</div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-xs text-slate-300 break-all select-all">
                    {selectedDecision.blobVersionedHash}
                  </div>
                </div>

                {/* Independent Verification Note */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2 text-xs font-mono text-stone-300">
                  <div className="flex items-center gap-2 text-stone-200 font-semibold">
                    <Cpu className="h-4 w-4" />
                    Independent Cryptographic Verification
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    The evidence JSON is canonicalized by sorting keys recursively, UTF-8 encoded, and hashed with SHA-256. Anyone can independently reproduce this exact hash from the raw FRED observations.
                  </p>
                </div>

                {/* Footer Action */}
                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11px] font-mono text-slate-500">
                    Model: bulwark-risk-v1 (Weights: 70% spread, 30% yield)
                  </span>
                  <Button
                    variant="cyber"
                    size="sm"
                    onClick={handleCopyModalPayload}
                    className="font-mono text-xs"
                  >
                    {copiedModalJson ? (
                      <>
                        <Check className="h-3.5 w-3.5 mr-1 text-stone-200" />
                        Copied Payload
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 mr-1" />
                        Copy Verification JSON
                      </>
                    )}
                  </Button>
                </div>

              </div>
            )}
          </DialogContent>
        </Dialog>

      </div>
    </section>
  )
}
