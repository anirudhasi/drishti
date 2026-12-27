import { Download, FileSpreadsheet, Printer, Search } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, Dot, StatusPill } from '../components/ui'
import { STATUS, STATUS_ORDER, fmtINR, noPriceText, priceKey } from '../status'
import { bidderOf, data, findingsFor, overall, paramOf, useStore, shortNo, buyer } from '../store'

function exportCsv(effective: (f: typeof data.findings[number]) => string, sep = ',') {
  const rows = [['Bidder code', 'Bidder', 'Rank', 'Parameter', 'Clause', 'AI status', 'Final status', 'Extracted', 'Expected', 'Remark']]
  for (const f of data.findings) {
    const b = bidderOf(f.bidder), p = paramOf(f.param)
    rows.push([b.code, b.name, b.rank, p.name, p.clause, STATUS[f.status].label, STATUS[effective(f) as keyof typeof STATUS].label, f.extracted, f.expected, f.remark])
  }
  const csv = '﻿' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(sep)).join('\r\n')
  return csv
}
function download(csv: string) {
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `Drishti_${shortNo()}_evaluation.csv`; a.click() } catch { /* blocked */ }
}

export default function Reports() {
  const { bidder, setBidder, effective, decisions, go, audit } = useStore()
  const [copied, setCopied] = useState(false)
  const [q, setQ] = useState('')
  const b = bidderOf(bidder)
  const fs = findingsFor(bidder)
  const st = fs.map(effective)
  const o = overall(st)
  const tone = { good: 'from-emerald-500 to-emerald-600', warn: 'from-amber-500 to-amber-600', bad: 'from-red-500 to-red-600', info: 'from-blue-500 to-blue-600' }[o.tone]
  const gaps = fs.filter(f => ['mismatch', 'missing', 'clarification', 'manual'].includes(effective(f)))
  const queries = fs.filter(f => { const s = effective(f); return s === 'clarification' || s === 'missing' || s === 'mismatch' }).map(f => decisions[f.bidder + '|' + f.param]?.action === 'query' ? decisions[f.bidder + '|' + f.param].reason! : f.query).filter(Boolean) as string[]
  const list = [...data.bidders].sort((x, y) => priceKey(x) - priceKey(y)).filter(x => (x.name + x.code).toLowerCase().includes(q.toLowerCase()))
  const myAudit = audit.filter(a => a.bidder === bidder)

  return (
    <div className="grid grid-cols-1 gap-4 p-6 pt-4 lg:grid-cols-[260px_1fr]">
      <Card className="no-print scroll-thin max-h-[calc(100vh-130px)] overflow-auto p-2">
        <div className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-1.5 dark:border-slate-700"><Search size={14} className="text-ink-muted" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Find bidder" className="w-full bg-transparent text-[12.5px] outline-none" /></div>
        <div className="mt-2 space-y-0.5">
          {list.map(x => {
            const oo = overall(findingsFor(x.code).map(effective))
            const dot = { good: 'bg-emerald-500', warn: 'bg-amber-500', bad: 'bg-red-500', info: 'bg-blue-500' }[oo.tone]
            return <button key={x.code} onClick={() => setBidder(x.code)} className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] ${x.code === bidder ? 'bg-brand text-white' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
              <span className="num w-7 text-[11px] opacity-70">{x.rank}</span><span className="flex-1 truncate font-medium">{x.name}</span><span className={`h-2 w-2 rounded-full ${dot}`} />
            </button>
          })}
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="print-area overflow-hidden">
          <div className={`bg-gradient-to-r ${tone} px-6 py-5 text-white`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[.16em] opacity-80">Bidder evaluation summary · {data.tender.number}{data.tender.segment ? ` · Segment ${data.tender.segment}` : ''}</div>
                <div className="mt-1 text-[22px] font-bold">{b.name}</div>
                <div className="mt-0.5 font-mono text-[12px] opacity-90">{b.code} · {/^\d/.test(b.firmType) ? 'firm type unclear' : b.firmType} · GSTIN {b.gstin} · MSME {b.msmeDeclared}</div>
              </div>
              <div className="text-right">
                <div className="rounded-full bg-white/20 px-3 py-1 text-[13px] font-bold">{o.label}</div>
                <div className="num mt-2 text-[12px] opacity-90">{b.amountInclGst ? <>{b.rank} · {data.tender.priceBasis === 'amount' ? '' : `${(b.quotedPct * 100).toFixed(2)}% · `}{fmtINR(b.amountInclGst)} incl GST</> : noPriceText()}</div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-px bg-line sm:grid-cols-7 dark:bg-slate-800">
            <div className="bg-white p-3 dark:bg-slate-900"><div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Documents</div><div className="num mt-1 text-xl font-semibold">{b.docCount}</div></div>
            {STATUS_ORDER.map(s => <div key={s} className="bg-white p-3 dark:bg-slate-900"><div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted"><Dot s={s} className="!h-2 !w-2" />{STATUS[s].short}</div><div className="num mt-1 text-xl font-semibold">{st.filter(x => x === s).length}</div></div>)}
          </div>
          <div className="p-5">
            <div className="mb-2 text-[13px] font-semibold">Compliance gaps and open checks ({gaps.length})</div>
            <table className="w-full text-[12.5px]">
              <thead className="text-left text-[10.5px] uppercase tracking-wider text-ink-muted"><tr><th className="py-1.5">Parameter</th><th>Clause</th><th>Status</th><th>Remark</th></tr></thead>
              <tbody>{gaps.map(f => (
                <tr key={f.param} onClick={() => go('cockpit', { bidder: f.bidder, param: f.param })} className="cursor-pointer border-t border-line align-top hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50">
                  <td className="py-2 pr-3 font-medium">{paramOf(f.param).name}</td><td className="pr-3 font-mono text-[11px] text-ink-muted">{paramOf(f.param).clause}</td>
                  <td className="pr-3"><StatusPill s={effective(f)} size="sm" /></td><td className="py-2 text-ink-muted">{f.remark}</td>
                </tr>))}
                {gaps.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-ink-muted">No gaps. Every parameter is Verified or Satisfied.</td></tr>}
              </tbody>
            </table>
            {b.pastQueries.length > 0 && <div className="mt-5 rounded-xl border border-line p-4 dark:border-slate-700">
              <div className="text-[13px] font-semibold">{buyer().short} queries already raised on this bid</div>
              {b.pastQueries.map((pq, i) => <div key={i} className="mt-2 text-[12.5px]"><span className="mr-2 rounded bg-slate-100 px-1.5 py-px font-mono text-[11px] dark:bg-slate-800">{pq.kind} {pq.date}</span>{pq.text}</div>)}
            </div>}
            {queries.length > 0 && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-500/30 dark:bg-amber-500/5">
              <div className="text-[13px] font-semibold text-amber-900 dark:text-amber-300">Draft clarification letter (AI draft for officer review)</div>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[12.5px]">{queries.map((x, i) => <li key={i}>{x}</li>)}</ol>
            </div>}
            {myAudit.length > 0 && <div className="mt-5"><div className="text-[13px] font-semibold">Officer decisions</div>
              {myAudit.map(a => <div key={a.id} className="mt-1 text-[12px] text-ink-muted">{new Date(a.at).toLocaleString('en-IN')} · {a.role} · {a.action} · {paramOf(a.param)?.name}{a.reason ? ` · “${a.reason}”` : ''}</div>)}</div>}
          </div>
        </Card>
        <div className="no-print flex flex-wrap gap-2">
          {window.self === window.top && <Button onClick={() => download(exportCsv(effective))}><FileSpreadsheet size={15} /> Export all bidders (Excel CSV)</Button>}
          <Button variant="outline" onClick={() => { navigator.clipboard?.writeText(exportCsv(effective, '\t').slice(1)).then(() => setCopied(true), () => setCopied(false)) }}><FileSpreadsheet size={15} /> {copied ? 'Copied, paste into Excel' : 'Copy table for Excel'}</Button>
          {window.self === window.top && <Button variant="outline" onClick={() => { try { window.print() } catch { /* blocked */ } }}><Printer size={15} /> Print / save as PDF</Button>}
          <Button variant="ghost" onClick={() => go('cockpit', { bidder, param: fs[0].param })}><Download size={15} /> Open in cockpit</Button>
        </div>
      </div>
    </div>
  )
}
