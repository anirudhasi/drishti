import { AnimatePresence, motion } from 'framer-motion'
import { FileStack, Play, RotateCcw, Sparkles, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button, Card, StatusPill } from '../components/ui'
import { STATUS, STATUS_ORDER, priceKey, priceLabel } from '../status'
import { data, findingOf, findingsFor, overall, useStore } from '../store'
import type { StatusKey } from '../types'

export default function Board() {
  const { scrutinyDone, setScrutinyDone, masterApproved, go, effective, decisions } = useStore()
  const bidders = useMemo(() => [...data.bidders].sort((a, b) => (a.folder === 'full' ? 0 : 1) - (b.folder === 'full' ? 0 : 1) || priceKey(a) - priceKey(b)), [])
  const params = data.parameters
  const total = bidders.length * params.length
  const [revealed, setRevealed] = useState(scrutinyDone ? total : 0)
  const [running, setRunning] = useState(false)
  const [filter, setFilter] = useState<StatusKey | null>(null)

  useEffect(() => {
    if (!running) return
    if (revealed >= total) { setRunning(false); setScrutinyDone(true); return }
    const t = setTimeout(() => setRevealed(r => Math.min(total, r + (r < params.length * 4 ? 2 : 7))), 28)
    return () => clearTimeout(t)
  }, [running, revealed])

  const cur = bidders[Math.min(bidders.length - 1, Math.floor(revealed / params.length))]
  const curP = params[revealed % params.length]
  const shownFindings = bidders.flatMap((b, bi) => params.map((p, pi) => ({ i: bi * params.length + pi, f: findingOf(b.code, p.id) }))).filter(x => x.i < revealed && x.f)
  const counts = Object.fromEntries(STATUS_ORDER.map(s => [s, shownFindings.filter(x => effective(x.f!) === s).length])) as Record<StatusKey, number>

  return (
    <div className="space-y-4 p-6 pt-4">
      <Card className="flex flex-wrap items-center gap-4 p-4">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-brand text-white shadow-md shadow-blue-600/30"><Zap size={20} /></span>
        <div className="min-w-[260px] flex-1">
          <div className="text-[15px] font-semibold">Parameter-wise scrutiny</div>
          <div className="text-[12px] text-ink-muted">
            {running ? <span className="flex items-center gap-1.5 text-brand"><Sparkles size={13} className="animate-spin" /> Checking <b>{cur?.name}</b> · {curP?.name}</span>
              : scrutinyDone ? `${data.findings.length} findings across ${bidders.length} bidders · AI extraction, NIT rules and PAN / GSTIN / Udyam checks`
                : masterApproved ? 'Parameter master approved. Ready to scrutinise every bidder.' : 'Approve the parameter master first, or run with the current draft.'}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {STATUS_ORDER.map(s => (
            <button key={s} onClick={() => setFilter(f => f === s ? null : s)} className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition ${filter === s ? 'border-transparent bg-ink text-white' : 'border-line bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900'}`}>
              <span className="h-2 w-2 rounded-full" style={{ background: STATUS[s].color }} />{STATUS[s].short}<span className="num opacity-70">{counts[s]}</span>
            </button>))}
        </div>
        {!scrutinyDone && !running && <Button onClick={() => { setRevealed(0); setRunning(true) }}><Play size={15} /> Run scrutiny</Button>}
        {scrutinyDone && <Button variant="ghost" onClick={() => { setScrutinyDone(false); setRevealed(0); setRunning(true) }}><RotateCcw size={14} /> Re-run</Button>}
      </Card>
      {running && <div className="h-1 overflow-hidden rounded-full bg-slate-200"><motion.div className="h-full bg-brand" animate={{ width: `${revealed / total * 100}%` }} /></div>}

      <Card className="scroll-thin overflow-auto">
        <table className="w-full border-separate border-spacing-0 text-[12px]">
          <thead>
            <tr>
              <th className="sticky left-0 top-0 z-20 min-w-[230px] border-b border-line bg-white px-4 py-3 text-left text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted dark:border-slate-700 dark:bg-slate-900">Bidder</th>
              <th className="sticky top-0 z-10 border-b border-line bg-white px-2 text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted dark:border-slate-700 dark:bg-slate-900">Overall</th>
              {params.map(p => (
                <th key={p.id} title={`${p.name} · ${p.clause}`} className="sticky top-0 z-10 h-[150px] min-w-[40px] border-b border-line bg-white px-0 pb-2 align-bottom dark:border-slate-700 dark:bg-slate-900">
                  <div className="mx-auto max-h-[128px] overflow-hidden text-ellipsis whitespace-nowrap text-left text-[11px] font-medium text-ink-muted" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>{p.name}</div>
                  <div className="mt-1 font-mono text-[9.5px] font-normal text-slate-400">{p.id}</div>
                </th>))}
            </tr>
          </thead>
          <tbody>
            {bidders.map((b, bi) => {
              const fs = findingsFor(b.code)
              const rowDone = revealed >= (bi + 1) * params.length
              const o = overall(fs.map(effective))
              const tone = { good: 'bg-emerald-50 text-emerald-700', warn: 'bg-amber-50 text-amber-700', bad: 'bg-red-50 text-red-700', info: 'bg-blue-50 text-blue-700' }[o.tone]
              return (
                <tr key={b.code} className="group">
                  <td className="sticky left-0 z-10 border-b border-line bg-white px-4 py-2 group-hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:group-hover:bg-slate-800">
                    <button onClick={() => go('reports', { bidder: b.code })} className="text-left">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-semibold"><span className="num text-ink-muted">{b.rank}</span> <span className="max-w-[170px] truncate">{b.name}</span>{b.folder === 'full' && <FileStack size={12} className="text-brand" />}</div>
                      <div className="font-mono text-[10.5px] text-ink-muted">{b.code} · {priceLabel(b)}</div>
                    </button>
                  </td>
                  <td className="border-b border-line px-2 text-center dark:border-slate-800">{rowDone ? <motion.span initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${tone}`}>{o.label}</motion.span> : <span className="text-slate-300">…</span>}</td>
                  {params.map((p, pi) => {
                    const i = bi * params.length + pi
                    const f = fs.find(x => x.param === p.id)
                    const s = f ? effective(f) : null
                    const dim = filter && s !== filter
                    const decided = f && decisions[f.bidder + '|' + f.param]
                    return (
                      <td key={p.id} className="border-b border-line p-1 text-center dark:border-slate-800">
                        <AnimatePresence>
                          {i < revealed && s ? (
                            <motion.button initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: dim ? .15 : 1 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                              onClick={() => go('cockpit', { bidder: b.code, param: p.id })} title={`${p.name}: ${STATUS[s].label}`}
                              className="relative mx-auto grid h-7 w-7 place-items-center rounded-lg transition hover:scale-110 hover:shadow-md" style={{ background: STATUS[s].color + '22', boxShadow: `inset 0 0 0 1.5px ${STATUS[s].color}` }}>
                              {s === 'verified' ? <svg viewBox="0 0 12 12" className="h-3.5 w-3.5"><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke={STATUS[s].color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> : <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS[s].color }} />}
                              {decided && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-ink" title="Officer decided" />}
                            </motion.button>
                          ) : <span className="mx-auto block h-7 w-7 rounded-lg bg-slate-100 dark:bg-slate-800" />}
                        </AnimatePresence>
                      </td>)
                  })}
                </tr>)
            })}
          </tbody>
        </table>
      </Card>
      <div className="flex flex-wrap items-center gap-4 text-[11.5px] text-ink-muted">
        {STATUS_ORDER.map(s => <span key={s}><StatusPill s={s} size="sm" /></span>)}
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-ink" /> officer decided</span>
        <span className="flex items-center gap-1"><FileStack size={12} className="text-brand" /> full document folder</span>
      </div>
    </div>
  )
}
