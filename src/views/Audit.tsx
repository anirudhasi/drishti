import { useState } from 'react'
import { History, RotateCcw } from 'lucide-react'
import { Button, Card, StatusPill } from '../components/ui'
import { bidderOf, paramOf, useStore } from '../store'

export default function Audit() {
  const { audit, reset } = useStore()
  const [sure, setSure] = useState(false)
  const label: Record<string, string> = { accept: 'Accepted AI finding', override: 'Overrode AI finding', query: 'Raised clarification', 'approve-master': 'Approved parameter master', run: 'Ran scrutiny', 'create-tender': 'Created new tender' }
  return (
    <div className="p-6 pt-4">
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><History size={19} /></span>
          <div className="flex-1"><div className="text-[15px] font-semibold">Audit trail</div><div className="text-[12px] text-ink-muted">Every officer action with time, role, before and after status, and reason</div></div>
          <Button variant={sure ? 'danger' : 'ghost'} onClick={() => { if (sure) { reset(); setSure(false) } else { setSure(true); setTimeout(() => setSure(false), 4000) } }}><RotateCcw size={14} /> {sure ? 'Click again to clear all' : 'Reset demo'}</Button>
        </div>
        {audit.length === 0 ? <div className="py-16 text-center text-sm text-ink-muted">No actions yet. Decisions made in the cockpit appear here.</div> : (
          <table className="w-full text-[12.5px]">
            <thead className="text-left text-[10.5px] uppercase tracking-wider text-ink-muted"><tr><th className="py-2">Time</th><th>Role</th><th>Action</th><th>Bidder</th><th>Parameter</th><th>Change</th><th>Reason</th></tr></thead>
            <tbody>{audit.map(a => (
              <tr key={a.id} className="border-t border-line align-top dark:border-slate-800">
                <td className="num whitespace-nowrap py-2 pr-3 text-ink-muted">{new Date(a.at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
                <td className="pr-3">{a.role}</td><td className="pr-3 font-medium">{label[a.action]}</td>
                <td className="pr-3">{a.bidder.length === 6 ? bidderOf(a.bidder)?.name : a.bidder}</td>
                <td className="pr-3">{paramOf(a.param)?.name ?? a.param}</td>
                <td className="pr-3">{a.from && a.to ? <span className="flex items-center gap-1"><StatusPill s={a.from} size="sm" />→<StatusPill s={a.to} size="sm" /></span> : '—'}</td>
                <td className="max-w-[320px] py-2 text-ink-muted">{a.reason ?? ''}</td>
              </tr>))}</tbody>
          </table>)}
      </Card>
    </div>
  )
}
