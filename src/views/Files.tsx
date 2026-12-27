import { useMemo, useState } from 'react'
import { FolderSearch } from 'lucide-react'
import { Card } from '../components/ui'
import { data, buyer } from '../store'
import type { CoverageStatus } from '../types'

const META: Record<CoverageStatus, { label: string; cls: string; help: string }> = {
  read: { label: 'Read fully', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30', help: 'Every page was read and used in the checks' },
  partial: { label: 'Read in part', cls: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30', help: 'Only some pages were used; the reason says which and why' },
  duplicate: { label: 'Duplicate', cls: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-700/40 dark:text-slate-300 dark:ring-slate-600', help: 'Same file as one already read' },
  nitcopy: { label: 'Copy of NIT', cls: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30', help: "Bidder's signed copy of IGL's own tender document" },
  other: { label: 'Other tender', cls: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30', help: 'Belongs to a different IGL tender in the bidder library' },
  notneeded: { label: 'Not needed', cls: 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700', help: 'Read, but no NIT check depends on it' },
  notreceived: { label: 'Not received', cls: 'bg-orange-50 text-orange-800 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/30', help: 'The tender needs it, but it was not in the folder received' },
  notread: { label: 'Not read', cls: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30', help: 'Not read yet; officer should look at it' },
}
const ORDER: CoverageStatus[] = ['read', 'partial', 'notread', 'notreceived', 'duplicate', 'nitcopy', 'other', 'notneeded']

export default function Files() {
  const rows = data.coverage ?? []
  const [f, setF] = useState<CoverageStatus | 'all'>('all')
  const [b, setB] = useState('all')
  const name = (c: string) => data.bidders.find(x => x.code === c)?.name ?? (c === 'IGL' || c === 'ORG' ? `${buyer().short} tender folder` : c)
  const counts = useMemo(() => Object.fromEntries(ORDER.map(s => [s, rows.filter(r => r.status === s).length])) as Record<CoverageStatus, number>, [rows])
  const shown = rows.filter(r => (f === 'all' || r.status === f) && (b === 'all' || r.bidder === b))
  const groups = [...new Set(rows.map(r => r.bidder))]
  return (
    <div className="p-6 pt-4">
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><FolderSearch size={19} /></span>
          <div className="flex-1">
            <div className="text-[15px] font-semibold">Files read for {data.tender.number}</div>
            <div className="text-[12px] text-ink-muted">Every file received for this tender, whether Drishti read it, and why a file was left out</div>
          </div>
          <div className="num text-[12px] text-ink-muted">{rows.filter(r => r.status !== 'notreceived').length} files</div>
        </div>
        {rows.length === 0 ? <div className="py-16 text-center text-sm text-ink-muted">No file list is stored for this tender yet.</div> : <>
          <div className="mb-4 flex flex-wrap gap-2">
            <button onClick={() => setF('all')} className={`rounded-full px-3 py-1 text-[12px] font-medium ring-1 ${f === 'all' ? 'bg-brand text-white ring-brand' : 'ring-line text-ink-muted hover:bg-slate-50 dark:ring-slate-700 dark:hover:bg-slate-800'}`}>All · {rows.length}</button>
            {ORDER.filter(s => counts[s]).map(s => (
              <button key={s} title={META[s].help} onClick={() => setF(s)} className={`rounded-full px-3 py-1 text-[12px] font-medium ring-1 ${META[s].cls} ${f === s ? 'ring-2 ring-offset-1 ring-offset-white dark:ring-offset-slate-900' : 'opacity-80 hover:opacity-100'}`}>{META[s].label} · {counts[s]}</button>))}
            <select value={b} onChange={e => setB(e.target.value)} className="ml-auto rounded-lg border border-line bg-white px-2 py-1 text-[12px] dark:border-slate-700 dark:bg-slate-900">
              <option value="all">All bidders</option>{groups.map(g => <option key={g} value={g}>{name(g)}</option>)}
            </select>
          </div>
          <table className="w-full text-[12.5px]">
            <thead className="text-left text-[10.5px] uppercase tracking-wider text-ink-muted"><tr><th className="py-2 pr-3">Bidder</th><th className="pr-3">File</th><th className="pr-3 text-right">Pages read</th><th className="pr-3">Status</th><th>Why</th></tr></thead>
            <tbody>{shown.map((r, i) => (
              <tr key={i} className="border-t border-line align-top dark:border-slate-800">
                <td className="whitespace-nowrap py-2 pr-3 font-medium">{name(r.bidder)}</td>
                <td className="max-w-[300px] break-words pr-3 py-2">{r.file}</td>
                <td className="num whitespace-nowrap pr-3 py-2 text-right text-ink-muted">{r.pages == null ? '—' : `${r.readPages ?? 0} / ${r.pages}`}</td>
                <td className="whitespace-nowrap pr-3 py-2"><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${META[r.status].cls}`}>{META[r.status].label}</span></td>
                <td className="py-2 text-ink-muted">{r.reason}</td>
              </tr>))}</tbody>
          </table>
        </>}
      </Card>
    </div>
  )
}
