import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ArrowLeft, ArrowRight, Brain, CheckCircle2, FilePlus2, FileSpreadsheet, FileText, FolderUp, Loader2, Plus, ScanSearch, ScanText, Sparkles, Trash2, UploadCloud, X } from 'lucide-react'
import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Button, Card, SectionTitle } from '../components/ui'
import { fmtCr } from '../status'
import { api } from '../api'
import { guessType, kindOf, readFile, uploadFile } from '../pdf'
import { data, PILOT, useStore } from '../store'
import type { Dataset } from '../types'

export const SLOTS = [
  { id: 'comm', name: 'NIT Commercial Volume', hint: 'BEC, EMD, forms, annexures (PDF). Drishti reads the rules from this.', accept: '.pdf', required: true, icon: FileText },
  { id: 'tech', name: 'NIT Technical Volume', hint: 'Scope and specifications (PDF, optional)', accept: '.pdf', required: false, icon: FileText },
  { id: 'tc', name: 'Tech-comm sheet', hint: 'Commercial terms bidders accept (XLSX, optional)', accept: '.xlsx,.xls,.csv', required: false, icon: FileSpreadsheet },
  { id: 'bids', name: 'Bidder documents', hint: 'Pick the folder that holds one sub-folder per bidder. You can also add these later.', accept: '.pdf,.xlsx,.xls,.jpg,.jpeg,.png', required: false, icon: FolderUp, multi: true },
] as const
type Slot = typeof SLOTS[number]
interface Picked { file: File; slot: string; bidder?: string }

const kb = (n: number) => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`
const rel = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name
export function bidderFromPath(f: File, fallback: string) {
  const parts = rel(f).split('/').filter(Boolean)
  return parts.length >= 3 ? parts[parts.length - 2] : parts.length === 2 ? parts[0] : fallback
}

export interface LogLine { id: number; text: string; state: 'run' | 'done' | 'error'; sub?: string }
export async function runPipeline(tid: string, items: Picked[], opts: { readNit: boolean; bidders: string[] }, log: (l: LogLine) => void, onData: (d: Dataset) => void) {
  let seq = 0
  const step = async (text: string, fn: (sub: (s: string) => void) => Promise<void>) => {
    const id = ++seq; log({ id, text, state: 'run' })
    try { await fn(s => log({ id, text, state: 'run', sub: s })); log({ id, text, state: 'done' }) } catch (e) { log({ id, text, state: 'error', sub: String((e as Error).message || e) }); throw e }
  }
  for (const it of items) {
    if (!kindOf(it.file.name)) continue
    const isNit = it.slot !== 'bids'
    await step(`Reading ${it.file.name}`, async sub => {
      const pages = await readFile(it.file, (i, n) => sub(`Page ${i} of ${n}`))
      sub(`Uploading ${pages.length} pages`)
      await uploadFile(tid, isNit ? 'NIT' : it.bidder!, it.file.name, pages, isNit ? (it.slot === 'tc' ? 'Tech-comm sheet' : 'NIT') : guessType(it.file.name))
    })
  }
  if (opts.readNit) await step('Drishti AI is reading the NIT rules', async sub => { sub('This takes one to three minutes'); onData(await api(`/api/tenders/${tid}/extract-nit`, { method: 'POST', body: '{}' })) })
  for (const b of opts.bidders) await step(`Scrutinising bidder ${b}`, async sub => { sub('Checking every parameter against the documents'); onData(await api(`/api/tenders/${tid}/scrutinize`, { method: 'POST', body: JSON.stringify({ bidder: b }) })) })
}

function LogView({ lines }: { lines: LogLine[] }) {
  return (
    <div className="space-y-1.5">
      {lines.map(l => (
        <motion.div key={l.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex items-start gap-3 rounded-xl px-3 py-2">
          {l.state === 'done' ? <CheckCircle2 size={18} className="mt-0.5 text-emerald-500" /> : l.state === 'error' ? <AlertTriangle size={18} className="mt-0.5 text-red-500" /> : <Loader2 size={18} className="mt-0.5 animate-spin text-brand" />}
          <div className="min-w-0"><div className="text-[13.5px] font-medium">{l.text}</div>{l.sub && <div className={`text-[12px] ${l.state === 'error' ? 'text-red-600' : 'text-ink-muted'}`}>{l.sub}</div>}</div>
        </motion.div>
      ))}
    </div>
  )
}

function Shell({ title, kicker, steps, step, onClose, children, footer }: { title: string; kicker: string; steps: string[]; step: number; onClose: () => void; children: ReactNode; footer: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <motion.div initial={{ y: 24, scale: .98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 16, opacity: 0 }} className="w-full max-w-3xl overflow-hidden rounded-[20px] bg-white shadow-2xl dark:bg-slate-900">
        <div className="relative bg-gradient-to-br from-navy-900 via-navy-800 to-blue-700 px-6 py-5 text-white">
          <div className="pointer-events-none absolute bottom-0 left-0 h-1 w-full bg-gradient-to-r from-igl-sun via-amber-300 to-igl-green" />
          <button onClick={onClose} className="absolute right-4 top-4 rounded-full p-1.5 text-blue-100 hover:bg-white/10"><X size={18} /></button>
          <div className="flex items-center gap-2 text-[12px] uppercase tracking-[.16em] text-blue-200"><FilePlus2 size={14} /> {kicker}</div>
          <h2 className="mt-1 text-[20px] font-bold">{title}</h2>
          <div className="mt-4 flex gap-2">
            {steps.map((s, i) => (
              <div key={s} className={`flex flex-1 items-center gap-2 rounded-lg px-3 py-2 text-[12.5px] ${i === step ? 'bg-white/20 ring-1 ring-white/50' : i < step ? 'bg-white/10' : 'bg-white/5 text-blue-100/70'}`}>
                {i < step ? <CheckCircle2 size={15} className="text-emerald-300" /> : <span className="grid h-4 w-4 place-items-center rounded-full border border-white/60 text-[9px]">{i + 1}</span>}{s}
              </div>
            ))}
          </div>
        </div>
        <div className="scroll-thin max-h-[60vh] overflow-auto px-6 py-5">{children}</div>
        <div className="flex items-center justify-between border-t border-line px-6 py-4 dark:border-slate-800">{footer}</div>
      </motion.div>
    </motion.div>
  )
}

const BLANK = { number: '', title: '', segment: '', location: '', estimate: '', bidDue: '', kind: 'Works · two-bid system' }
export function NewTenderModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { server, role, refreshTenders, setActive, applyDataset } = useStore()
  const [step, setStep] = useState(0)
  const [f, setF] = useState(BLANK)
  const [files, setFiles] = useState<Picked[]>([])
  const [lines, setLines] = useState<LogLine[]>([])
  const [state, setState] = useState<'idle' | 'run' | 'done' | 'error'>('idle')
  const [tid, setTid] = useState('')
  const set = (k: keyof typeof f, v: string) => setF(x => ({ ...x, [k]: v }))
  const close = () => { if (state === 'run') return; onClose(); if (tid) setActive(tid); setTimeout(() => { setStep(0); setFiles([]); setLines([]); setState('idle'); setTid(''); setF(BLANK) }, 300) }
  const log = (l: LogLine) => setLines(ls => ls.some(x => x.id === l.id) ? ls.map(x => x.id === l.id ? l : x) : [...ls, l])

  const addFiles = (slot: string, list: FileList | File[], bidder?: string) => {
    const arr = Array.from(list).filter(x => kindOf(x.name)).map(file => ({ file, slot, bidder: slot === 'bids' ? bidder || bidderFromPath(file, 'Bidder 1') : undefined }))
    setFiles(fs => [...fs.filter(y => !(y.slot === slot && slot !== 'bids')), ...arr])
    const cp = arr.map(a => a.file.name.match(/CP\s?-?(\d{4,6})/i)).find(Boolean)
    if (cp && !f.number) set('number', `IGL/ET2/CP/CP${cp[1]}`)
  }
  const start = async () => {
    setStep(2); setState('run'); setLines([])
    try {
      const { id } = await api<{ id: string }>('/api/tenders', { method: 'POST', body: JSON.stringify({ ...f, role }) }); setTid(id)
      const bidders = [...new Set(files.filter(x => x.slot === 'bids').map(x => x.bidder!))]
      await runPipeline(id, files, { readNit: true, bidders }, log, () => {})
      await refreshTenders(); setState('done')
    } catch { await refreshTenders(); setState('error') }
  }
  void applyDataset
  const bidCount = new Set(files.filter(x => x.slot === 'bids').map(x => x.bidder)).size

  return (
    <AnimatePresence>
      {open && (
        <Shell kicker="New tender" title="Set up a tender for scrutiny" steps={['Tender details', 'Upload documents', 'Drishti reads']} step={step} onClose={close}
          footer={<>
            {step === 1 ? <Button variant="ghost" onClick={() => setStep(0)}><ArrowLeft size={15} /> Back</Button> : <span className="text-[12px] text-ink-muted">{state === 'run' ? 'Keep this window open while Drishti works.' : ''}</span>}
            {step === 0 && <Button disabled={!f.number.trim() || !f.title.trim() || !server} onClick={() => setStep(1)}>Next: upload documents <ArrowRight size={15} /></Button>}
            {step === 1 && <Button disabled={!files.some(x => x.slot === 'comm')} onClick={start}><ScanText size={15} /> Create tender and read {bidCount ? `NIT + ${bidCount} bidders` : 'the NIT'}</Button>}
            {step === 2 && <Button disabled={state === 'run'} onClick={close}>{state === 'run' ? <><Loader2 size={15} className="animate-spin" /> Working…</> : <>Open tender <ArrowRight size={15} /></>}</Button>}
          </>}>
          {!server && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12.5px] text-amber-800">Creating a tender needs the online version of Drishti. This copy runs offline and shows only the built-in tenders.</div>}
          {step === 0 && (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Tender number *" v={f.number} on={v => set('number', v)} ph="IGL/ET2/CP/CP19120" />
              <Field label="Tender type" v={f.kind} on={v => set('kind', v)} ph="Works · two-bid system" />
              <div className="col-span-2"><Field label="Title of work *" v={f.title} on={v => set('title', v)} ph="Hiring of contractors for laying of..." /></div>
              <Field label="Segment / package" v={f.segment} on={v => set('segment', v)} ph="3" />
              <Field label="Location" v={f.location} on={v => set('location', v)} ph="Kandhala to Muzaffarnagar" />
              <Field label="Estimate (₹, excl. GST)" v={f.estimate} on={v => set('estimate', v.replace(/[^\d]/g, ''))} ph="64500000" hint={Number(f.estimate) ? fmtCr(Number(f.estimate)) : undefined} />
              <Field label="Bid due date" v={f.bidDue} on={v => set('bidDue', v)} type="date" />
              <div className="col-span-2 flex items-center gap-2 rounded-xl bg-brand-soft px-4 py-3 text-[12.5px] text-brand"><Sparkles size={14} /> Next you upload the NIT. Drishti reads its rules with AI and links each one to its page.</div>
            </div>
          )}
          {step === 1 && (
            <div className="space-y-3">
              {SLOTS.map(s => <SlotBox key={s.id} slot={s} files={files.filter(x => x.slot === s.id)} onAdd={(l, b) => addFiles(s.id, l, b)} onRemove={file => setFiles(fs => fs.filter(x => x.file !== file))} />)}
              <p className="text-[11.5px] text-ink-muted">Pages are read in your browser and stored in Drishti's database for this tender. PDFs up to 150 pages each.</p>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-xl border border-line p-4 dark:border-slate-700">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><Brain size={20} /></span>
                <div><div className="text-[14px] font-semibold">{f.number}</div><div className="text-[12px] text-ink-muted">{files.length} files · {kb(files.reduce((a, b) => a + b.file.size, 0))}{bidCount ? ` · ${bidCount} bidders` : ''}</div></div>
              </div>
              <LogView lines={lines} />
              {state === 'done' && <div className="rounded-xl bg-emerald-50 p-3 text-[12.5px] text-emerald-800">Done. Open the tender to review the parameter master{bidCount ? ' and the scrutiny results' : ''}.</div>}
              {state === 'error' && <div className="rounded-xl bg-red-50 p-3 text-[12.5px] text-red-700">One step failed. The tender is saved; open it to retry or add documents.</div>}
            </div>
          )}
        </Shell>
      )}
    </AnimatePresence>
  )
}

export function AddDocsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { active, applyDataset, refreshTenders } = useStore()
  const [files, setFiles] = useState<Picked[]>([])
  const [lines, setLines] = useState<LogLine[]>([])
  const [state, setState] = useState<'idle' | 'run' | 'done' | 'error'>('idle')
  const log = (l: LogLine) => setLines(ls => ls.some(x => x.id === l.id) ? ls.map(x => x.id === l.id ? l : x) : [...ls, l])
  const close = () => { if (state === 'run') return; onClose(); setTimeout(() => { setFiles([]); setLines([]); setState('idle') }, 300) }
  const bidders = [...new Set(files.map(x => x.bidder!))]
  const start = async () => {
    setState('run')
    try { await runPipeline(active, files, { readNit: false, bidders }, log, d => applyDataset(d)); await refreshTenders(); setState('done') } catch { setState('error') }
  }
  return (
    <AnimatePresence>
      {open && (
        <Shell kicker="Bidder documents" title="Add bidder documents and scrutinise" steps={['Pick folders', 'Drishti reads and checks']} step={state === 'idle' ? 0 : 1} onClose={close}
          footer={<><span className="text-[12px] text-ink-muted">{bidders.length ? `${bidders.length} bidders · ${files.length} files` : 'One sub-folder per bidder works best'}</span>
            {state === 'idle' ? <Button disabled={!files.length} onClick={start}><ScanSearch size={15} /> Read and scrutinise</Button> : <Button disabled={state === 'run'} onClick={close}>{state === 'run' ? <><Loader2 size={15} className="animate-spin" /> Working…</> : 'Close'}</Button>}</>}>
          {state === 'idle'
            ? <SlotBox slot={SLOTS[3]} files={files} onAdd={(l, b) => setFiles(fs => [...fs, ...Array.from(l).filter(x => kindOf(x.name)).map(file => ({ file, slot: 'bids', bidder: b || bidderFromPath(file, 'Bidder 1') }))])} onRemove={file => setFiles(fs => fs.filter(x => x.file !== file))} />
            : <LogView lines={lines} />}
          {state === 'done' && <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-[12.5px] text-emerald-800">Scrutiny saved. Open the Scrutiny Board to review.</div>}
          {state === 'error' && <div className="mt-3 rounded-xl bg-red-50 p-3 text-[12.5px] text-red-700">One step failed. What finished is saved; you can try again.</div>}
        </Shell>
      )}
    </AnimatePresence>
  )
}

function Field({ label, v, on, ph, type = 'text', hint }: { label: string; v: string; on: (v: string) => void; ph?: string; type?: string; hint?: string }) {
  return (
    <label className="block">
      <span className="flex justify-between text-[12px] font-medium text-ink-muted">{label}{hint && <span className="text-brand">{hint}</span>}</span>
      <input type={type} value={v} onChange={e => on(e.target.value)} placeholder={ph}
        className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-[13.5px] outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 dark:border-slate-700 dark:bg-slate-800" />
    </label>
  )
}

function SlotBox({ slot, files, onAdd, onRemove }: { slot: Slot; files: Picked[]; onAdd: (l: FileList | File[], bidder?: string) => void; onRemove: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const dirRef = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [name, setName] = useState('')
  const multi = 'multi' in slot
  const Icon = slot.icon
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) onAdd(e.dataTransfer.files, multi ? name || undefined : undefined) }
  const groups = multi ? [...new Set(files.map(f => f.bidder))] : []
  return (
    <div onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}
      className={`rounded-xl border-2 border-dashed p-3 transition ${over ? 'border-brand bg-brand-soft' : files.length ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20' : 'border-line dark:border-slate-700'}`}>
      <div className="flex items-center gap-3">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${files.length ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}`}>{files.length ? <CheckCircle2 size={18} /> : <Icon size={18} />}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-semibold">{slot.name}{slot.required && <span className="ml-1 text-red-500">*</span>}</div>
          <div className="text-[12px] text-ink-muted">{slot.hint}</div>
        </div>
        <input ref={ref} type="file" hidden multiple={multi} accept={slot.accept} onChange={e => { if (e.target.files) onAdd(e.target.files, multi ? name || 'Bidder 1' : undefined); e.target.value = '' }} />
        {multi && <input ref={dirRef} type="file" hidden multiple {...{ webkitdirectory: '' }} onChange={e => { if (e.target.files) onAdd(e.target.files); e.target.value = '' }} />}
        {multi && <Button variant="outline" className="!px-3 !py-1.5 !text-[12.5px]" onClick={() => dirRef.current?.click()}><FolderUp size={14} /> Folder</Button>}
        <Button variant="outline" className="!px-3 !py-1.5 !text-[12.5px]" onClick={() => ref.current?.click()}><UploadCloud size={14} /> {files.length && !multi ? 'Replace' : multi ? 'Files' : 'Browse'}</Button>
      </div>
      {multi && <div className="mt-2 pl-12"><input value={name} onChange={e => setName(e.target.value)} placeholder="Bidder code or name for loose files (folders are named automatically)" className="w-full rounded-lg border border-line bg-white px-3 py-1.5 text-[12.5px] outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-800" /></div>}
      {files.length > 0 && (
        <div className="mt-2 space-y-1 pl-12">
          {multi ? groups.map(g => { const fs = files.filter(f => f.bidder === g); return (
            <div key={g} className="flex items-center gap-2 text-[12px]"><FolderUp size={12} className="text-brand" /><b className="font-semibold">{g}</b><span className="text-ink-muted">{fs.length} files · {kb(fs.reduce((a, b) => a + b.file.size, 0))}</span>
              <button onClick={() => fs.forEach(f => onRemove(f.file))} className="ml-auto text-slate-400 hover:text-red-500"><X size={13} /></button></div>) })
            : files.map(x => (
              <div key={x.file.name} className="flex items-center gap-2 text-[12px]"><FileText size={12} className="text-ink-muted" /><span className="truncate">{x.file.name}</span><span className="text-ink-muted">{kb(x.file.size)}</span>
                <button onClick={() => onRemove(x.file)} className="ml-auto text-slate-400 hover:text-red-500"><X size={13} /></button></div>))}
        </div>
      )}
    </div>
  )
}

export function TenderSwitcher({ onNew }: { onNew: () => void }) {
  const { tenders, active, setActive } = useStore()
  const Chip = ({ id, num, sub, tag }: { id: string; num: string; sub: string; tag: string }) => (
    <button onClick={() => setActive(id)} className={`min-w-[210px] shrink-0 rounded-xl border px-3 py-2 text-left transition ${active === id ? 'border-brand bg-white shadow-sm ring-2 ring-brand/20 dark:bg-slate-900' : 'border-line bg-white/70 hover:border-brand dark:border-slate-700 dark:bg-slate-900/60'}`}>
      <div className="flex items-center justify-between gap-2"><span className="text-[13px] font-semibold">{num}</span>
        <span className={`rounded-full px-2 py-px text-[10px] font-semibold ${tag === 'Pilot' ? 'bg-emerald-50 text-emerald-700' : tag === 'Scrutinised' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'}`}>{tag}</span></div>
      <div className="mt-0.5 truncate text-[11.5px] text-ink-muted">{sub}</div>
    </button>
  )
  return (
    <div className="scroll-thin flex items-center gap-2 overflow-x-auto pb-1">
      <span className="mr-1 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Tenders</span>
      <Chip id={PILOT} num="CP18949" sub="Seg 2 · Shamli to Kandhala · 22 bids" tag="Pilot" />
      <Chip id="cm18730" num="CM18730" sub="9 Emergency Response Vehicles · 8 bids" tag="New" />
      <Chip id="htmaker" num="HT Maker" sub="NSIC · Hammer & Toolkit Maker · 6 bids" tag="New" />
      {tenders.map(t => <Chip key={t.id} id={t.id} num={t.number.split('/').pop()!} sub={`${t.segment ? `Seg ${t.segment} · ` : ''}${t.params} rules · ${t.bidders} bidders · ${t.files} files`} tag={t.status === 'scrutinised' ? 'Scrutinised' : t.status === 'mapped' ? 'Rules ready' : 'New'} />)}
      <button onClick={onNew} className="flex min-w-[170px] shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand/40 px-3 py-3 text-[13px] font-semibold text-brand transition hover:border-brand hover:bg-brand-soft">
        <Plus size={16} /> New tender
      </button>
    </div>
  )
}

export function TenderWorkspace({ onAddDocs }: { onAddDocs: () => void }) {
  const { active, go, applyDataset, refreshTenders, setActive } = useStore()
  const t = data.tender
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const nitDocs = data.docs.filter(d => d.bidder === 'NIT')
  const bidDocs = data.docs.filter(d => d.bidder !== 'NIT')
  const bidders = [...new Set(bidDocs.map(d => d.bidder))]
  const run = async (label: string, fn: () => Promise<Dataset>) => { setBusy(label); setErr(''); try { applyDataset(await fn()); await refreshTenders() } catch (e) { setErr(String((e as Error).message)) } finally { setBusy('') } }
  const steps = [
    { name: 'Upload NIT', sub: `${nitDocs.length} file${nitDocs.length === 1 ? '' : 's'}`, state: nitDocs.length ? 'done' : 'next' },
    { name: 'Map NIT', sub: data.parameters.length ? `${data.parameters.length} rules` : 'AI reads the rules', state: data.parameters.length ? 'done' : nitDocs.length ? 'next' : 'todo' },
    { name: 'Ingest bids', sub: bidDocs.length ? `${bidDocs.length} files · ${bidders.length} bidders` : 'Add after bid opening', state: bidDocs.length ? 'done' : data.parameters.length ? 'next' : 'todo' },
    { name: 'Scrutinise', sub: data.findings.length ? `${data.findings.length} findings` : 'AI checks every rule', state: data.findings.length ? 'done' : 'todo' },
    { name: 'Report', sub: 'Report cards, export', state: 'todo' },
  ]
  return (
    <div className="space-y-5">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-navy-900 via-navy-800 to-blue-700 p-6 text-white shadow-xl shadow-blue-950/20">
        <div className="pointer-events-none absolute bottom-0 left-0 h-1.5 w-full bg-gradient-to-r from-igl-sun via-amber-300 to-igl-green opacity-80" />
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-[12px] font-medium uppercase tracking-[.16em] text-blue-200">Tender setup</div>
            <h1 className="mt-2 text-[24px] font-bold leading-tight">{t.number}</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-blue-100/90">{t.title}{t.segment && ` · Segment ${t.segment}`}{t.segmentName && `: ${t.segmentName}`}{t.estimate ? ` · Estimate ${fmtCr(t.estimate)} excl. GST` : ''}{t.bidDue && ` · Bid due ${t.bidDue}`}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {data.parameters.length > 0 && <Button onClick={() => go('mapper')} className="!bg-white !text-navy-900 hover:!bg-blue-50">Review parameter master <ArrowRight size={16} /></Button>}
            {data.parameters.length > 0 && <button onClick={onAddDocs} className="flex items-center gap-1.5 rounded-full border border-white/40 px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-white/10"><FolderUp size={14} /> Add bidder documents</button>}
            {nitDocs.length > 0 && !data.parameters.length && <Button disabled={!!busy} onClick={() => run('Reading the NIT', () => api(`/api/tenders/${active}/extract-nit`, { method: 'POST', body: '{}' }))} className="!bg-white !text-navy-900">{busy ? <Loader2 size={15} className="animate-spin" /> : <Brain size={15} />} Read NIT rules with AI</Button>}
            {bidders.length > 0 && !data.findings.length && data.parameters.length > 0 && <Button disabled={!!busy} onClick={async () => { for (const b of bidders) await run(`Scrutinising ${b}`, () => api(`/api/tenders/${active}/scrutinize`, { method: 'POST', body: JSON.stringify({ bidder: b }) })) }} className="!bg-white !text-navy-900">{busy ? <Loader2 size={15} className="animate-spin" /> : <ScanSearch size={15} />} Run AI scrutiny</Button>}
            <button onClick={async () => { await api(`/api/tenders/${active}`, { method: 'DELETE' }); await refreshTenders(); setActive(PILOT) }} className="flex items-center gap-1 text-[11.5px] text-blue-200 hover:text-white"><Trash2 size={12} /> Delete this tender</button>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-5 gap-2">
          {steps.map((s, i) => (
            <div key={s.name} className={`rounded-xl border px-3 py-2.5 ${s.state === 'done' ? 'border-white/20 bg-white/12' : s.state === 'next' ? 'border-white/60 bg-white/20 ring-2 ring-white/30' : 'border-white/10 bg-white/5'}`}>
              <div className="flex items-center gap-2 text-[13px] font-semibold">{s.state === 'done' ? <CheckCircle2 size={16} className="text-emerald-300" /> : <span className="grid h-4 w-4 place-items-center rounded-full border border-white/60 text-[9px]">{i + 1}</span>}{s.name}</div>
              <div className="mt-0.5 text-[11px] text-blue-100/80">{s.sub}</div>
            </div>
          ))}
        </div>
      </motion.div>
      {(busy || err) && <div className={`flex items-center gap-2 rounded-xl p-3 text-[13px] ${err ? 'bg-red-50 text-red-700' : 'bg-brand-soft text-brand'}`}>{err ? <AlertTriangle size={15} /> : <Loader2 size={15} className="animate-spin" />}{err || `${busy}… this can take a few minutes`}</div>}
      <div className="grid gap-5 xl:grid-cols-5">
        <Card className="p-5 xl:col-span-3">
          <SectionTitle title="Documents received" sub="Every page is stored with the tender and can be opened as evidence" />
          {data.docs.length === 0 ? <div className="py-10 text-center text-sm text-ink-muted">No documents yet.</div> : (
            <div className="space-y-2">
              {['NIT', ...bidders].map(b => {
                const ds = data.docs.filter(d => d.bidder === b)
                return (
                  <div key={b} className="flex items-center gap-3 rounded-xl border border-line p-3 dark:border-slate-700">
                    <CheckCircle2 size={18} className={ds.length ? 'text-emerald-500' : 'text-slate-300'} />
                    <div className="min-w-0 flex-1"><div className="text-[13.5px] font-medium">{b === 'NIT' ? 'NIT documents' : data.bidders.find(x => x.code === b)?.name || b}</div><div className="truncate text-[12px] text-ink-muted">{ds.map(d => d.label).join(', ') || 'Not uploaded'}</div></div>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800">{ds.reduce((a, d) => a + d.pageCount, 0)} pages</span>
                  </div>)
              })}
            </div>)}
        </Card>
        <Card className="p-5 xl:col-span-2">
          <SectionTitle title="What happens next" sub="Same flow as the pilot tender" right={<Sparkles size={16} className="text-brand" />} />
          <ol className="space-y-3 text-[13px] leading-relaxed">
            {[
              ['Drishti reads the NIT', 'Every eligibility rule (BEC, EMD, MSE, forms) is pulled out and linked to its page.'],
              ['Officer approves the master', 'Check the rules once in the NIT Mapper. They are locked for every bidder.'],
              ['Add bidder folders', 'Pick the folder with one sub-folder per bidder. Scans are read by AI vision.'],
              ['Verify and report', 'GSTIN and PAN are checked by rule; you accept, override or query each finding.'],
            ].map(([a, b], i) => (
              <li key={a} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">{i + 1}</span><span><b className="font-semibold">{a}.</b> <span className="text-ink-muted">{b}</span></span></li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  )
}
