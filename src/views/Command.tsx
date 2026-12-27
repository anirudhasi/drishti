import { motion } from 'framer-motion'
import { AlertOctagon, FilePlus2, FolderUp, Loader2, ArrowRight, Brain, CheckCircle2, FileStack, Files, Info, ListChecks, MessageCircleQuestion, ScanSearch, Sparkles, TriangleAlert, Users } from 'lucide-react'
import { Button, Card, Kpi, SectionTitle } from '../components/ui'
import { STATUS, STATUS_ORDER, fmtCr, priceKey, priceLabel } from '../status'
import { useState } from 'react'
import { data, findingsFor, isBuiltin, overall, useStore, shortNo, buyer } from '../store'
import { AddDocsModal, NewTenderModal, TenderSwitcher, TenderWorkspace } from './NewTender'

export default function Command() {
  const { active, loading } = useStore()
  const [open, setOpen] = useState(false)
  const [add, setAdd] = useState(false)
  const setup = !isBuiltin(active) && !data.findings.length
  return (
    <div className="space-y-4 p-6">
      <TenderSwitcher onNew={() => setOpen(true)} />
      {loading ? <div className="flex items-center gap-2 p-10 text-ink-muted"><Loader2 size={18} className="animate-spin" /> Loading tender…</div>
        : setup ? <TenderWorkspace onAddDocs={() => setAdd(true)} /> : <Pilot onNew={() => isBuiltin(active) ? setOpen(true) : setAdd(true)} />}
      <NewTenderModal open={open} onClose={() => setOpen(false)} />
      <AddDocsModal open={add} onClose={() => setAdd(false)} />
    </div>
  )
}

function Pilot({ onNew }: { onNew: () => void }) {
  const { masterApproved, scrutinyDone, decisions, go, effective, active } = useStore()
  const t = data.tender
  const all = data.findings
  const counts = Object.fromEntries(STATUS_ORDER.map(s => [s, all.filter(f => effective(f) === s).length])) as Record<string, number>
  const verifiedCount = Object.keys(decisions).length
  const steps = [
    { name: 'Map NIT', sub: `${data.parameters.length} rules extracted`, done: masterApproved, v: 'mapper' as const },
    { name: 'Ingest bids', sub: `${data.docs.length - 1} files indexed`, done: true, v: 'board' as const },
    { name: 'Scrutinise', sub: scrutinyDone ? `${all.length} findings` : 'AI + rules + API checks', done: scrutinyDone, v: 'board' as const },
    { name: 'Verify', sub: `${verifiedCount} decisions`, done: verifiedCount >= 5, v: 'cockpit' as const },
    { name: 'Report', sub: 'Report cards, export', done: false, v: 'reports' as const },
  ]
  const next = steps.find(s => !s.done) ?? steps[4]
  const hour = new Date().getHours()
  const ranked = [...data.bidders].sort((a, b) => priceKey(a) - priceKey(b))

  return (
    <div className="space-y-5">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-navy-900 via-navy-800 to-blue-700 p-6 text-white shadow-xl shadow-blue-950/20">
        <svg className="pointer-events-none absolute -right-16 -top-24 h-[420px] w-[420px] opacity-[.12]" viewBox="0 0 100 100"><g fill="none" stroke="#fff" strokeWidth=".6">{[10, 18, 26, 34, 42].map(r => <circle key={r} cx="50" cy="50" r={r} />)}</g><path d="M8 50c9-16 23-25 42-25s33 9 42 25c-9 16-23 25-42 25S17 66 8 50z" fill="none" stroke="#fff" strokeWidth="1.4" /><circle cx="50" cy="50" r="11" fill="#fff" /></svg>
        <div className="pointer-events-none absolute bottom-0 left-0 h-1.5 w-full bg-gradient-to-r from-igl-sun via-amber-300 to-igl-green opacity-80" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-[12px] font-medium uppercase tracking-[.16em] text-blue-200">Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'} · {buyer().name}</div>
            <h1 className="mt-2 text-[26px] font-bold leading-tight">Every bid, seen clearly.</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-blue-100/90">{t.title}.{t.segment ? ` Segment ${t.segment}${t.segmentName ? `: ${t.segmentName}` : ''}.` : ''}{t.estimate ? ` Estimate ${fmtCr(t.estimate)} excl. GST ·` : ''} {t.biddersSubmitted} bids received · bid due {t.bidDue}.</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Button onClick={() => go(next.v)} className="!bg-white !text-navy-900 hover:!bg-blue-50">{next.name === 'Report' && next.done ? 'Open reports' : `Next: ${next.name}`} <ArrowRight size={16} /></Button>
            <button onClick={onNew} className="flex items-center gap-1.5 rounded-full border border-white/40 px-3 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-white/10">{isBuiltin(active) ? <><FilePlus2 size={14} /> New tender / upload NIT</> : <><FolderUp size={14} /> Add bidder documents</>}</button>
            <span className="text-[11px] text-blue-200">Drishti suggests · the officer decides</span>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-5 gap-2">
          {steps.map((s, i) => (
            <button key={s.name} onClick={() => go(s.v)} className={`group rounded-xl border px-3 py-2.5 text-left transition ${s.done ? 'border-white/20 bg-white/12' : s === next ? 'border-white/60 bg-white/20 ring-2 ring-white/30' : 'border-white/10 bg-white/5'}`}>
              <div className="flex items-center gap-2 text-[13px] font-semibold">
                {s.done ? <CheckCircle2 size={16} className="text-emerald-300" /> : <span className="grid h-4 w-4 place-items-center rounded-full border border-white/60 text-[9px]">{i + 1}</span>}
                {s.name}
              </div>
              <div className="mt-0.5 text-[11px] text-blue-100/80">{s.sub}</div>
            </button>
          ))}
        </div>
      </motion.div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Kpi delay={.05} label="Bidders in scope" value={data.bidders.length} sub={`${t.biddersSubmitted} submitted · ${data.bidders.filter(b => b.folder === 'full').length} full folders`} icon={<Users size={18} />} />
        <Kpi delay={.1} label="Documents" value={data.docs.length - 1} sub="OCR + text, page-indexed" icon={<Files size={18} />} tone="slate" />
        <Kpi delay={.15} label="Parameters" value={data.parameters.length} sub={masterApproved ? 'Master approved' : 'Awaiting approval'} icon={<ListChecks size={18} />} tone="green" />
        <Kpi delay={.2} label="Compliance gaps" value={scrutinyDone ? counts.mismatch + counts.missing : '—'} sub="Mismatch + missing" icon={<TriangleAlert size={18} />} tone="red" />
        <Kpi delay={.25} label="Clarifications" value={scrutinyDone ? counts.clarification : '—'} sub="Query to bidder needed" icon={<MessageCircleQuestion size={18} />} tone="amber" />
        <Kpi delay={.3} label="Manual checks" value={scrutinyDone ? counts.manual : '—'} sub="Low confidence or no file" icon={<ScanSearch size={18} />} tone="blue" />
      </div>

      <Card className="p-5">
        <SectionTitle title="Scrutiny lifecycle snapshot" sub="Findings by current status · click a tile to see them on the board" />
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-6">
          {STATUS_ORDER.map(s => (
            <button key={s} onClick={() => go('board')} className="rounded-xl border border-transparent px-3 py-2 text-left transition hover:border-line hover:bg-slate-50 dark:hover:bg-slate-800">
              <div className="flex items-center gap-2 text-[12px] text-ink-muted"><span className="h-2 w-2 rounded-full" style={{ background: STATUS[s].color }} />{STATUS[s].label}</div>
              <div className="num mt-1 text-[24px] font-semibold">{scrutinyDone ? counts[s] : '—'}</div>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-5">
        <Card className="p-5 xl:col-span-3">
          <SectionTitle title="AI insights" sub={`Patterns Drishti found across the bids · from the ${shortNo()} files`} right={<span className="flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand"><Sparkles size={12} /> Claude</span>} />
          <div className="space-y-2.5">
            {data.insights.map((ins, i) => (
              <motion.button key={ins.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .1 + i * .06 }}
                onClick={() => ins.bidder && go(ins.param ? 'cockpit' : 'reports', { bidder: ins.bidder, param: ins.param })}
                className="flex w-full items-start gap-3 rounded-xl border border-line p-3 text-left transition hover:border-brand hover:shadow-sm dark:border-slate-700">
                <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${ins.severity === 'high' ? 'bg-red-50 text-red-600' : ins.severity === 'medium' ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'}`}>
                  {ins.severity === 'high' ? <AlertOctagon size={16} /> : ins.severity === 'medium' ? <TriangleAlert size={16} /> : <Info size={16} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold">{ins.title}</span>
                  <span className="mt-0.5 block text-[12.5px] leading-relaxed text-ink-muted">{ins.text}</span>
                </span>
                {ins.bidder && <ArrowRight size={15} className="mt-1 shrink-0 text-slate-300" />}
              </motion.button>
            ))}
          </div>
        </Card>
        <Card className="p-5 xl:col-span-2">
          <SectionTitle title={t.noPrice ? 'Bidder result' : 'Price rank vs compliance'} sub={t.noPrice ? 'Price bids are not in the files, so there is no L1 / L2' : t.priceBasis === 'amount' ? 'Lowest total (incl. GST) first · status after scrutiny' : 'Lowest quotes first · status after scrutiny'} right={<Brain size={16} className="text-brand" />} />
          <div className="scroll-thin max-h-[560px] overflow-auto">
            <table className="w-full text-[12.5px]">
              <thead className="sticky top-0 bg-white text-left text-[10.5px] uppercase tracking-wider text-ink-muted dark:bg-slate-900"><tr><th className="py-2">Rank</th><th>Bidder</th><th className="text-right">Quoted</th><th className="pl-3">Status</th></tr></thead>
              <tbody>
                {ranked.map(b => {
                  const o = overall(findingsFor(b.code).map(effective))
                  const tone = { good: 'bg-emerald-50 text-emerald-700', warn: 'bg-amber-50 text-amber-700', bad: 'bg-red-50 text-red-700', info: 'bg-blue-50 text-blue-700' }[o.tone]
                  return (
                    <tr key={b.code} onClick={() => go('reports', { bidder: b.code })} className="cursor-pointer border-t border-line hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60">
                      <td className="num py-2 font-semibold text-ink-muted">{b.rank}</td>
                      <td className="max-w-[170px] truncate pr-2 font-medium">{b.name}{b.folder === 'full' && <FileStack size={12} className="ml-1 inline text-brand" />}</td>
                      <td className={`num whitespace-nowrap text-right font-semibold ${t.priceBasis === 'amount' ? 'text-ink' : b.quotedPct < 0 ? 'text-emerald-600' : 'text-red-600'}`}>{b.amountInclGst ? priceLabel(b) : '—'}</td>
                      <td className="pl-3">{scrutinyDone ? <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${tone}`}>{o.label}</span> : <span className="text-ink-muted">—</span>}</td>
                    </tr>)
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] text-ink-muted"><FileStack size={11} className="text-brand" /> full document folder available in the data set</div>
        </Card>
      </div>
    </div>
  )
}
