import { AnimatePresence, motion } from 'framer-motion'
import { Bot, Check, ChevronDown, CircleCheck, CircleX, MessageSquareWarning, PenLine, ShieldCheck, Sparkles, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DocViewer } from '../components/DocViewer'
import { Button, Card, Kbd, StatusPill } from '../components/ui'
import { STATUS, STATUS_ORDER, noPriceText, priceKey, priceLabel } from '../status'
import { bidderOf, data, docOf, findingsFor, overall, paramOf, useStore } from '../store'
import type { StatusKey } from '../types'

export default function Cockpit() {
  const { bidder, setBidder, param, setParam, decide, decisions, effective, role } = useStore()
  const b = bidderOf(bidder)
  const fs = findingsFor(bidder)
  const f = fs.find(x => x.param === param) ?? fs[0]
  const p = paramOf(f.param)
  const doc = f.evidence ? docOf(f.evidence.doc) : undefined
  const dec = decisions[f.bidder + '|' + f.param]
  const [mode, setMode] = useState<null | 'override' | 'query'>(null)
  const [ovStatus, setOvStatus] = useState<StatusKey>('satisfied')
  const [reason, setReason] = useState('')
  const [query, setQuery] = useState(f.query ?? '')
  const [pick, setPick] = useState(false)
  useEffect(() => { setMode(null); setReason(''); setQuery(f.query ?? ''); setOvStatus(f.status === 'satisfied' ? 'clarification' : 'satisfied') }, [f.bidder, f.param])

  const idx = fs.indexOf(f)
  const move = (d: number) => setParam(fs[(idx + d + fs.length) % fs.length].param)
  const accept = () => { decide(f, { action: 'accept', status: f.status }); setTimeout(() => move(1), 350) }
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName.match(/INPUT|TEXTAREA|SELECT/)) return
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
      else if (e.key === 'a') accept()
      else if (e.key === 'o') { e.preventDefault(); setMode('override') }
      else if (e.key === 'q') { e.preventDefault(); setMode('query') }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  })
  const o = overall(fs.map(effective))
  const tone = { good: 'bg-emerald-50 text-emerald-700', warn: 'bg-amber-50 text-amber-700', bad: 'bg-red-50 text-red-700', info: 'bg-blue-50 text-blue-700' }[o.tone]
  const done = fs.filter(x => decisions[x.bidder + '|' + x.param]).length

  return (
    <div className="grid h-[calc(100vh-110px)] grid-cols-1 gap-4 p-6 pt-4 xl:grid-cols-[minmax(600px,1.05fr)_minmax(460px,0.95fr)]">
      <div className="flex min-h-0 flex-col gap-3">
        <Card className="relative p-4">
          <button onClick={() => setPick(v => !v)} className="flex w-full items-center gap-3 text-left">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-900 text-[13px] font-bold text-white">{b.rank}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 text-[16px] font-semibold"><span className="truncate">{b.name}</span><ChevronDown size={16} className="text-ink-muted" /></span>
              <span className="font-mono text-[11.5px] text-ink-muted">{b.code} · {/^\d/.test(b.firmType) ? 'firm type unclear' : b.firmType} · GSTIN {b.gstin} · {b.amountInclGst ? `quoted ${priceLabel(b)}` : noPriceText()}</span>
            </span>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${tone}`}>{o.label}</span>
          </button>
          <div className="mt-3 flex items-center gap-3 text-[11.5px] text-ink-muted">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><motion.div className="h-full bg-emerald-500" animate={{ width: `${done / fs.length * 100}%` }} /></div>
            <span className="num">{done}/{fs.length} verified by officer</span>
          </div>
          <AnimatePresence>{pick && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="card scroll-thin absolute left-3 right-3 top-[70px] z-30 max-h-[380px] overflow-auto p-1.5">
              {[...data.bidders].sort((x, y) => (x.folder === 'full' ? 0 : 1) - (y.folder === 'full' ? 0 : 1) || priceKey(x) - priceKey(y)).map(x => (
                <button key={x.code} onClick={() => { setBidder(x.code); setPick(false) }} className={`flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-[12.5px] ${x.code === bidder ? 'bg-brand-soft text-brand' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                  <span className="num w-8 text-ink-muted">{x.rank}</span><span className="flex-1 truncate">{x.name}</span>{x.folder === 'full' && <span className="rounded bg-blue-50 px-1.5 text-[10px] text-brand">full folder</span>}
                </button>))}
            </motion.div>)}</AnimatePresence>
        </Card>

        <div className="grid min-h-0 flex-1 grid-cols-[210px_1fr] gap-3">
          <Card className="scroll-thin min-h-0 overflow-auto p-1.5">
            {fs.map(x => {
              const s = effective(x); const d = decisions[x.bidder + '|' + x.param]
              return (
                <button key={x.param} onClick={() => setParam(x.param)} className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition ${x.param === f.param ? 'bg-brand text-white shadow' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/70" style={{ background: STATUS[s].color }} />
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">{paramOf(x.param).name}</span>
                  {d && <Check size={13} className={x.param === f.param ? 'text-white' : 'text-emerald-600'} />}
                </button>)
            })}
          </Card>

          <Card className="scroll-thin min-h-0 overflow-auto p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono text-[11px] text-ink-muted">{p.id} · {p.clause} · {p.category}</div>
                <div className="mt-0.5 text-[16px] font-semibold">{p.name}</div>
              </div>
              <StatusPill s={effective(f)} />
            </div>
            {dec && <div className="mt-2 rounded-lg bg-slate-50 px-3 py-1.5 text-[11.5px] text-ink-muted dark:bg-slate-800">Officer {dec.action === 'accept' ? 'accepted the AI finding' : dec.action === 'override' ? `overrode AI (${STATUS[f.status].label} → ${STATUS[dec.status].label})` : 'raised a query'}{dec.reason ? `: “${dec.reason}”` : ''}</div>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">NIT expects</div><div className="mt-1 text-[12.5px] leading-snug">{f.expected}</div></div>
              <div className="rounded-xl p-3" style={{ background: STATUS[f.status].color + '14' }}><div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Bidder submitted</div><div className="mt-1 text-[12.5px] font-medium leading-snug">{f.extracted}</div></div>
            </div>
            <div className="mt-3 text-[13px] leading-relaxed"><b>Remark:</b> {f.remark}</div>
            <div className="mt-3 flex items-center gap-2 text-[11px] text-ink-muted">
              <Sparkles size={12} className="text-brand" /> AI confidence
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full" style={{ width: `${f.confidence * 100}%`, background: f.confidence > .85 ? '#16a34a' : f.confidence > .6 ? '#f59e0b' : '#3b82f6' }} /></div>
              <span className="num">{Math.round(f.confidence * 100)}%</span>
            </div>
            {f.checks && f.checks.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {f.checks.map((c, i) => (
                  <motion.div key={i} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .1 * i }} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[12px] dark:border-slate-700">
                    {c.result === 'pass' ? <CircleCheck size={15} className="text-emerald-600" /> : c.result === 'fail' ? <CircleX size={15} className="text-red-600" /> : <TriangleAlert size={15} className="text-amber-500" />}
                    <span className="w-14 font-semibold">{c.kind}</span><span className="flex-1 text-ink-muted">{c.detail}</span>
                    {c.demo && <span className="rounded bg-slate-100 px-1.5 py-px text-[9.5px] font-semibold uppercase text-slate-500 dark:bg-slate-800">Demo data</span>}
                  </motion.div>))}
              </div>)}
            <div className="mt-3 rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-3 dark:border-blue-500/20 dark:from-blue-500/10 dark:to-transparent">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-brand"><Bot size={13} /> Why Drishti says this</div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink dark:text-slate-200">{f.reasoning}</p>
            </div>

            <AnimatePresence mode="wait">
              {mode === 'override' && (
                <motion.div key="ov" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-3 overflow-hidden rounded-xl border border-line p-3 dark:border-slate-700">
                  <div className="text-[12px] font-semibold">Override AI finding</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">{STATUS_ORDER.filter(s => s !== f.status).map(s => (
                    <button key={s} onClick={() => setOvStatus(s)} className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium ring-1 ${ovStatus === s ? 'text-white ring-transparent' : 'ring-line'}`} style={ovStatus === s ? { background: STATUS[s].color } : {}}>{STATUS[s].label}</button>))}</div>
                  <textarea autoFocus value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason (required, saved to the audit trail)" className="mt-2 h-16 w-full resize-none rounded-lg border border-line bg-white p-2 text-[12.5px] outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-900" />
                  <div className="mt-2 flex justify-end gap-2"><Button variant="ghost" onClick={() => setMode(null)}>Cancel</Button><Button disabled={reason.trim().length < 4} onClick={() => { decide(f, { action: 'override', status: ovStatus, reason }); setMode(null) }}><PenLine size={14} /> Save override</Button></div>
                </motion.div>)}
              {mode === 'query' && (
                <motion.div key="q" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-3 overflow-hidden rounded-xl border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-500/30 dark:bg-amber-500/5">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-800 dark:text-amber-300"><MessageSquareWarning size={14} /> Clarification query (AI draft, edit before sending)</div>
                  <textarea value={query} onChange={e => setQuery(e.target.value)} className="mt-2 h-24 w-full resize-none rounded-lg border border-amber-200 bg-white p-2 text-[12.5px] outline-none focus:border-amber-500 dark:border-amber-500/30 dark:bg-slate-900" />
                  <div className="mt-2 flex justify-end gap-2"><Button variant="ghost" onClick={() => setMode(null)}>Cancel</Button><Button variant="amber" onClick={() => { decide(f, { action: 'query', status: 'clarification', reason: query }); setMode(null) }}>Add to query letter</Button></div>
                </motion.div>)}
            </AnimatePresence>
          </Card>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-navy-900 p-2 text-white shadow-lg">
          <Button onClick={accept} className="flex-1 !bg-emerald-500 hover:!bg-emerald-600"><ShieldCheck size={16} /> Accept <Kbd>A</Kbd></Button>
          <Button onClick={() => setMode('override')} className="flex-1 !bg-white/10 hover:!bg-white/20"><PenLine size={15} /> Override <Kbd>O</Kbd></Button>
          <Button onClick={() => setMode('query')} className="flex-1 !bg-amber-500 hover:!bg-amber-600"><MessageSquareWarning size={15} /> Query <Kbd>Q</Kbd></Button>
          <span className="px-2 text-[10.5px] text-blue-200">↑ ↓ to move · {role}</span>
        </div>
      </div>

      <div className="min-h-0">
        <DocViewer doc={doc} page={f.evidence?.page} boxes={f.evidence?.boxes} quote={f.evidence?.quote}
          empty={f.status === 'missing' ? 'No document for this parameter was found in the bidder’s submission. That is why it is marked Missing.' : data.tender.org ? 'This finding compares all the bids, so there is no single page to show.' : 'This finding comes from the Tech-comm sheet or a registry check, so there is no PDF page to show.'} />
      </div>
    </div>
  )
}
