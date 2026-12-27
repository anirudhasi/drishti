import { motion } from 'framer-motion'
import { BadgeCheck, Lock, Sparkles, Wand2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DocViewer } from '../components/DocViewer'
import { Button, Card } from '../components/ui'
import { data, docOf, useStore, shortNo } from '../store'

const CAT_COLOR: Record<string, string> = {
  'Technical BEC': 'bg-indigo-50 text-indigo-700', 'Financial BEC': 'bg-emerald-50 text-emerald-700', 'EMD & MSME': 'bg-amber-50 text-amber-700',
  'Documents': 'bg-slate-100 text-slate-700', 'Statutory': 'bg-sky-50 text-sky-700', 'Commercial': 'bg-fuchsia-50 text-fuchsia-700',
}

export default function Mapper() {
  const { masterApproved, approveMaster, go, role } = useStore()
  const [sel, setSel] = useState(data.parameters[0].id)
  const [shown, setShown] = useState(masterApproved ? data.parameters.length : 0)
  const nit = docOf('NIT')
  useEffect(() => {
    if (shown >= data.parameters.length) return
    const t = setTimeout(() => setShown(s => s + 1), shown === 0 ? 700 : 170)
    return () => clearTimeout(t)
  }, [shown])
  const p = data.parameters.find(x => x.id === sel)!
  const extracting = shown < data.parameters.length
  const cats = [...new Set(data.parameters.map(x => x.category))]

  return (
    <div className="grid h-[calc(100vh-110px)] grid-cols-1 gap-4 p-6 pt-4 xl:grid-cols-[minmax(460px,1fr)_minmax(420px,1fr)]">
      <div className="flex min-h-0 flex-col gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><Wand2 size={19} /></span>
            <div className="flex-1">
              <div className="text-[15px] font-semibold">Parameter master · {shortNo()}{data.tender.segment ? ` Seg ${data.tender.segment}` : ''}</div>
              <div className="text-[12px] text-ink-muted">{extracting ? `Reading ${data.tender.org ? nit?.label : 'Commercial Volume'} (${nit?.pageCount} pages)${data.tender.org ? '' : ' and Tech-comm sheet'}…` : `${data.parameters.length} rules extracted from the NIT, each linked to its clause and page`}</div>
            </div>
            {masterApproved ? <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[12px] font-semibold text-emerald-700"><Lock size={13} /> Approved · v1 locked</span>
              : <Button disabled={extracting} onClick={() => { approveMaster(); setTimeout(() => go('board'), 600) }}><BadgeCheck size={16} /> Approve as {role === 'Administrator' ? 'Administrator' : role}</Button>}
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><motion.div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-brand" animate={{ width: `${(shown / data.parameters.length) * 100}%` }} /></div>
        </Card>
        <Card className="scroll-thin min-h-0 flex-1 overflow-auto p-2">
          {cats.map(c => (
            <div key={c} className="mb-1">
              <div className="sticky top-0 z-10 bg-white/95 px-3 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-[.12em] text-ink-muted backdrop-blur dark:bg-slate-900/95">{c}</div>
              {data.parameters.filter(x => x.category === c).map(x => {
                const idx = data.parameters.indexOf(x)
                if (idx >= shown) return null
                return (
                  <motion.button key={x.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} onClick={() => setSel(x.id)}
                    className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition ${sel === x.id ? 'bg-brand-soft ring-1 ring-blue-200 dark:bg-blue-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}>
                    <span className="num mt-0.5 w-9 shrink-0 font-mono text-[11px] text-ink-muted">{x.id}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2"><span className="text-[13.5px] font-semibold">{x.name}</span>{x.mandatory && <span className="rounded bg-red-50 px-1.5 text-[10px] font-semibold text-red-600">MUST</span>}</span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-ink-muted">{x.expected}</span>
                    </span>
                    <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">{x.clause}</span>
                  </motion.button>)
              })}
            </div>))}
          {extracting && <div className="flex items-center gap-2 px-4 py-3 text-[12px] text-brand"><Sparkles size={14} className="animate-pulse" /> Extracting next rule…</div>}
        </Card>
      </div>
      <div className="flex min-h-0 flex-col gap-3">
        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${CAT_COLOR[p.category]}`}>{p.category}</span>
            <span className="font-mono text-[12px] text-ink-muted">{p.clause} · NIT page {p.nitPage}</span>
            <span className="ml-auto flex items-center gap-1 text-[11px] text-ink-muted"><Sparkles size={12} className="text-brand" /> AI confidence {(p.confidence * 100).toFixed(0)}%</span>
          </div>
          <div className="mt-2 text-[16px] font-semibold">{p.name}</div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-[12.5px]">
            <div><div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">Expected value</div><div className="mt-0.5">{p.expected}</div></div>
            <div><div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">Validation rule · {p.ruleType}</div><div className="mt-0.5 font-mono text-[11.5px]">{p.rule}</div></div>
            <div className="col-span-2"><div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">Evidence sources</div><div className="mt-0.5">{p.evidenceSources}</div></div>
          </div>
        </Card>
        <div className="min-h-0 flex-1"><DocViewer doc={nit} page={p.nitPage} boxes={p.nitBoxes} /></div>
      </div>
    </div>
  )
}
