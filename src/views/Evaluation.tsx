import { useMemo, useState } from 'react'
import { Download, Sheet } from 'lucide-react'
import { Button, Card } from '../components/ui'
import { STATUS, noPriceText } from '../status'
import { data, useStore } from '../store'
import { bname, buildCba, buildTba, downloadExcel, loadComments, lowLimit, lowRows, otherRows, rowKey, saveComments, tbaCols, type Cell } from '../evaluation'

const TABS = [
  { id: 'cba', name: 'CBA', sub: 'Commercial bid analysis' },
  { id: 'tba', name: 'TBA', sub: 'Technical bid analysis' },
  { id: 'other', name: 'Other', sub: 'Files not used + low OCR' },
] as const
const COV: Record<string, string> = { partial: 'Read in part', duplicate: 'Duplicate', nitcopy: 'Copy of NIT', other: 'Other tender', notneeded: 'Not needed', notread: 'Not read', notreceived: 'Not received' }

function C({ c }: { c: Cell }) {
  const s = c.status && STATUS[c.status]
  return <td className="border-l border-line px-2.5 py-2 align-top dark:border-slate-800" style={s ? { boxShadow: `inset 3px 0 0 ${s.color}` } : undefined}>
    <span className="whitespace-pre-line">{c.text}</span></td>
}

export default function Evaluation() {
  const { effective } = useStore()
  const [tab, setTab] = useState<typeof TABS[number]['id']>('cba')
  const [busy, setBusy] = useState(false)
  const [com, setCom] = useState(loadComments)
  const cba = useMemo(() => buildCba(effective), [effective])
  const tba = useMemo(() => buildTba(effective), [effective])
  const other = otherRows(), low = lowRows()
  const setC = (k: string, v: string) => { const n = { ...com, [k]: v }; setCom(n); saveComments(n) }
  return (
    <div className="p-6 pt-4">
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><Sheet size={19} /></span>
          <div className="flex-1">
            <div className="text-[15px] font-semibold">Bid evaluation · {data.tender.number}</div>
            <div className="text-[12px] text-ink-muted">{data.tender.org ? `CBA, TBA and Other sheets, built from the ${data.tender.org.short} tender rules.` : 'Client format (CBA, TBA, Other), filled from the scrutiny results.'} Officer overrides are included.</div>
          </div>
          <Button disabled={busy} onClick={async () => { setBusy(true); try { await downloadExcel(effective) } finally { setBusy(false) } }}><Download size={15} /> {busy ? 'Preparing…' : 'Download Excel'}</Button>
        </div>
        <div className="mb-4 flex gap-2">
          {TABS.map(t => <button key={t.id} onClick={() => setTab(t.id)} className={`rounded-xl px-4 py-2 text-left ring-1 transition ${tab === t.id ? 'bg-brand text-white ring-brand' : 'ring-line hover:bg-slate-50 dark:ring-slate-700 dark:hover:bg-slate-800'}`}>
            <div className="text-[13px] font-semibold">{t.name}</div><div className={`text-[10.5px] ${tab === t.id ? 'text-blue-100' : 'text-ink-muted'}`}>{t.sub}</div></button>)}
        </div>
        <div className="overflow-x-auto">
          {tab === 'cba' && <table className="w-full min-w-[900px] text-[12px]">
            <thead><tr className="text-left text-[10.5px] uppercase tracking-wider text-ink-muted"><th className="sticky left-0 z-10 w-[260px] bg-white py-2 pr-3 dark:bg-slate-900">Parameter</th>
              {cba.bidders.map(b => <th key={b.code} className="min-w-[220px] border-l border-line px-2.5 dark:border-slate-800">{b.name}<div className="font-normal normal-case">{b.rank !== '—' ? b.rank : noPriceText()}</div></th>)}</tr></thead>
            <tbody>{cba.rows.flatMap((r, i) => [
              ...(r.group ? [<tr key={'g' + i}><td colSpan={cba.bidders.length + 1} className="bg-slate-50 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand dark:bg-slate-800/60">{r.group}</td></tr>] : []),
              <tr key={i} className="border-t border-line dark:border-slate-800"><td className="sticky left-0 z-10 bg-white py-2 pr-3 align-top font-medium dark:bg-slate-900">{r.label}</td>{r.cells.map((c, j) => <C key={j} c={c} />)}</tr>])}</tbody>
          </table>}
          {tab === 'tba' && <table className="w-full min-w-[2600px] text-[12px]">
            <thead><tr className="text-left text-[10.5px] uppercase tracking-wider text-ink-muted">{tbaCols().map(h => <th key={h} className="border-l border-line px-2.5 py-2 first:border-l-0 dark:border-slate-800">{h}</th>)}</tr></thead>
            <tbody>{tba.map((r, i) => <tr key={i} className="border-t border-line dark:border-slate-800">{r.map((c, j) => j < 2 ? <td key={j} className="px-2.5 py-2 align-top font-medium">{c.text}</td> : <C key={j} c={c} />)}</tr>)}</tbody>
          </table>}
          {tab === 'other' && <div className="space-y-6">
            <div>
              <div className="mb-2 text-[13px] font-semibold">1. Documents not referred in CBA / TBA <span className="font-normal text-ink-muted">· {other.length} files · add your comment, it is saved in this browser and goes into the Excel</span></div>
              {other.length === 0 ? <div className="py-6 text-center text-ink-muted">No file list stored for this tender.</div> :
                <table className="w-full text-[12px]"><thead><tr className="text-left text-[10.5px] uppercase tracking-wider text-ink-muted"><th className="py-2 pr-3">Bidder</th><th className="pr-3">File</th><th className="pr-3">Status</th><th className="pr-3">Why not used</th><th className="w-[260px]">Dealing officer comment</th></tr></thead>
                  <tbody>{other.map(r => <tr key={rowKey(r)} className="border-t border-line align-top dark:border-slate-800">
                    <td className="whitespace-nowrap py-2 pr-3 font-medium">{bname(r.bidder)}</td><td className="max-w-[260px] break-words py-2 pr-3">{r.file}</td>
                    <td className="whitespace-nowrap py-2 pr-3">{COV[r.status] ?? r.status}</td><td className="py-2 pr-3 text-ink-muted">{r.reason}</td>
                    <td className="py-1.5"><textarea rows={1} value={com[rowKey(r)] ?? ''} onChange={e => setC(rowKey(r), e.target.value)} placeholder="Comment…" className="w-full resize-y rounded-lg border border-line bg-white px-2 py-1 text-[12px] dark:border-slate-700 dark:bg-slate-900" /></td></tr>)}</tbody></table>}
            </div>
            <div>
              <div className="mb-2 text-[13px] font-semibold">2. Pages read with OCR confidence below {lowLimit()}% <span className="font-normal text-ink-muted">· {low.length} pages · officer should look at these pages directly</span></div>
              {low.length === 0 ? <div className="py-6 text-center text-ink-muted">No low-confidence pages recorded for this tender.</div> :
                <table className="w-full text-[12px]"><thead><tr className="text-left text-[10.5px] uppercase tracking-wider text-ink-muted"><th className="py-2 pr-3">Bidder</th><th className="pr-3">Document</th><th className="pr-3 text-right">Page</th><th className="pr-3 text-right">Confidence</th><th className="text-right">Lines below 90%</th></tr></thead>
                  <tbody>{low.map((l, i) => <tr key={i} className="border-t border-line dark:border-slate-800">
                    <td className="whitespace-nowrap py-2 pr-3 font-medium">{bname(l.bidder)}</td><td className="py-2 pr-3">{l.label}</td><td className="num pr-3 text-right">{l.page}</td>
                    <td className={`num pr-3 text-right font-semibold ${l.conf < 75 ? 'text-red-600' : 'text-amber-600'}`}>{l.conf}%</td><td className="num text-right text-ink-muted">{l.lowLines} / {l.lines}</td></tr>)}</tbody></table>}
            </div>
          </div>}
        </div>
      </Card>
    </div>
  )
}
