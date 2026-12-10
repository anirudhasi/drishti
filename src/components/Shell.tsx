import { AnimatePresence, motion } from 'framer-motion'
import { Bell, ChevronLeft, ChevronRight, ClipboardCheck, FileSearch, FileText, Grid3x3, History, LayoutDashboard, Moon, RefreshCw, ScanEye, Sun, UserCircle2, Users, AlertTriangle, MessageCircleQuestion, ListChecks, BookOpen, FolderSearch, Sheet } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { data, findingsFor, useStore, type Role, type View } from '../store'

const MODULES: { v: View; name: string; sub: string; icon: ReactNode }[] = [
  { v: 'command', name: 'Command Center', sub: 'Tender, pipeline & AI insights', icon: <LayoutDashboard size={18} /> },
  { v: 'mapper', name: 'NIT Mapper', sub: 'Rules → parameter master', icon: <FileSearch size={18} /> },
  { v: 'board', name: 'Scrutiny Board', sub: 'Bidders × parameters', icon: <Grid3x3 size={18} /> },
  { v: 'cockpit', name: 'Verification Cockpit', sub: 'Evidence side by side', icon: <ScanEye size={18} /> },
  { v: 'reports', name: 'Bidder Reports', sub: 'Report cards & queries', icon: <ClipboardCheck size={18} /> },
  { v: 'evaluation', name: 'Bid Evaluation', sub: 'CBA · TBA · Other (Excel)', icon: <Sheet size={18} /> },
]
const PLATFORM: { v: View; name: string; sub: string; icon: ReactNode }[] = [
  { v: 'files', name: 'Files Read', sub: 'What was read, what was left', icon: <FolderSearch size={18} /> },
  { v: 'audit', name: 'Audit Trail', sub: 'Every decision, logged', icon: <History size={18} /> },
]

export function Sidebar() {
  const { view, go } = useStore()
  const [collapsed, setCollapsed] = useState(false)
  const Item = ({ m }: { m: typeof MODULES[number] }) => {
    const active = view === m.v
    return (
      <button onClick={() => go(m.v)} className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${active ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-900/40' : 'text-white/85 hover:bg-white/8'}`}>
        <span className={active ? 'text-white' : 'text-blue-200/80'}>{m.icon}</span>
        {!collapsed && <span className="min-w-0">
          <span className="block truncate text-[13.5px] font-semibold">{m.name}</span>
          <span className={`block truncate text-[10.5px] ${active ? 'text-blue-100' : 'text-side-muted'}`}>{m.sub}</span>
        </span>}
      </button>
    )
  }
  return (
    <aside className={`no-print sticky top-0 flex h-screen shrink-0 flex-col bg-gradient-to-b from-navy-900 via-navy-900 to-navy-800 transition-all ${collapsed ? 'w-[76px]' : 'w-[252px]'}`}>
      <div className="flex items-center gap-3 px-4 pb-4 pt-5">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-900/50">
          <svg viewBox="0 0 32 32" className="h-6 w-6"><path d="M3 16c3.2-5.8 7.5-8.6 13-8.6s9.8 2.8 13 8.6c-3.2 5.8-7.5 8.6-13 8.6S6.2 21.8 3 16z" fill="none" stroke="#fff" strokeWidth="2.2" /><circle cx="16" cy="16" r="4.8" fill="#fff" /><circle cx="16" cy="16" r="2" fill="#2563EB" /></svg>
        </div>
        {!collapsed && <div>
          <div className="text-[17px] font-bold tracking-tight text-white">Drishti</div>
          <div className="text-[10.5px] text-side-muted">Bid Intelligence Platform</div>
        </div>}
      </div>
      <button onClick={() => setCollapsed(c => !c)} className="absolute -right-3 top-16 z-10 grid h-6 w-6 place-items-center rounded-full bg-blue-600 text-white shadow ring-2 ring-canvas">{collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}</button>
      <nav className="side-scroll flex-1 space-y-1 overflow-y-auto px-3">
        {!collapsed && <div className="px-2 pb-1.5 pt-2 text-[10.5px] font-semibold uppercase tracking-[.14em] text-side-muted">Modules</div>}
        {MODULES.map(m => <Item key={m.v} m={m} />)}
        {!collapsed && <div className="px-2 pb-1.5 pt-5 text-[10.5px] font-semibold uppercase tracking-[.14em] text-side-muted">Platform</div>}
        {PLATFORM.map(m => <Item key={m.v} m={m} />)}
      </nav>
      {!collapsed && <div className="m-3 rounded-xl bg-white/6 p-3 text-[11px] text-side-muted">
        <div className="flex items-center gap-2 text-white/90"><span className="h-2 w-2 rounded-full bg-igl-sun" /><span className="font-semibold">Indraprastha Gas Limited</span></div>
        <div className="mt-1">{data.tender.number.split('/').pop()}{data.tender.segment ? ` · Segment ${data.tender.segment}` : data.tender.kind ? ` · ${data.tender.kind}` : ''}</div>
        <div className="mt-0.5 text-[10px] opacity-70">v1.0 · AI by Claude</div>
      </div>}
    </aside>
  )
}

function Clock() {
  const [t, setT] = useState(new Date())
  useEffect(() => { const i = setInterval(() => setT(new Date()), 30000); return () => clearInterval(i) }, [])
  return <div className="hidden text-right text-[11px] leading-tight text-ink-muted xl:block"><div>{t.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}</div><div className="num">{t.getFullYear()} {t.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })}</div></div>
}

export function Topbar() {
  const { go, view, dark, setDark, role, setRole, effective, scrutinyDone, audit } = useStore()
  const [menu, setMenu] = useState(false)
  const all = data.bidders.flatMap(b => findingsFor(b.code))
  const st = all.map(effective)
  const gaps = scrutinyDone ? st.filter(s => s === 'mismatch' || s === 'missing').length : 0
  const clar = scrutinyDone ? st.filter(s => s === 'clarification').length : 0
  const chips: { label: string; n: number | string; icon: ReactNode; v: View; badge: string }[] = [
    { label: 'Bidders', n: data.bidders.length, icon: <Users size={15} />, v: 'board', badge: 'bg-white/20 text-white' },
    { label: 'Parameters', n: data.parameters.length, icon: <ListChecks size={15} />, v: 'mapper', badge: 'bg-emerald-100 text-emerald-700' },
    { label: 'Open gaps', n: gaps, icon: <AlertTriangle size={15} />, v: 'board', badge: 'bg-rose-100 text-rose-700' },
    { label: 'Clarifications', n: clar, icon: <MessageCircleQuestion size={15} />, v: 'reports', badge: 'bg-amber-100 text-amber-700' },
  ]
  const activeChip = view === 'mapper' ? 1 : view === 'reports' ? 3 : 0
  return (
    <header className="no-print sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-white/85 px-5 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
      <div className="flex flex-1 flex-wrap items-center gap-2">
        {chips.map((c, i) => (
          <button key={c.label} onClick={() => go(c.v)} className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition ${i === activeChip ? 'bg-brand text-white shadow-md shadow-blue-600/25' : 'border border-line bg-white text-ink hover:border-brand dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'}`}>
            {c.icon}{c.label}
            <span className={`num rounded-md px-1.5 py-0.5 text-[11px] ${i === activeChip ? 'bg-white/20 text-white' : c.badge}`}>{c.n}</span>
          </button>
        ))}
        <div className="ml-2 hidden items-center gap-1.5 text-[12px] text-ink-muted 2xl:flex"><BookOpen size={14} /> {data.tender.number}</div>
      </div>
      <Clock />
      <button title="Refresh" onClick={() => location.reload()} className="rounded-full p-2 text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800"><RefreshCw size={17} /></button>
      <button title="Theme" onClick={() => setDark(!dark)} className="rounded-full p-2 text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800">{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
      <button title="Activity" onClick={() => go('audit')} className="relative rounded-full p-2 text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800"><Bell size={17} />{audit.length > 0 && <span className="num absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9.5px] font-bold text-white">{audit.length}</span>}</button>
      <div className="relative">
        <button onClick={() => setMenu(m => !m)} className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-slate-100 dark:hover:bg-slate-800">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-white"><UserCircle2 size={18} /></span>
          <span className="text-left text-[12.5px] font-semibold leading-tight">{role}<span className="block text-[10px] font-normal text-ink-muted">Switch role</span></span>
        </button>
        <AnimatePresence>{menu && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="card absolute right-0 mt-2 w-56 p-1.5">
            {(['Dealing Officer', 'C&P Reviewer', 'Administrator'] as Role[]).map(r => (
              <button key={r} onClick={() => { setRole(r); setMenu(false) }} className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${r === role ? 'bg-brand-soft text-brand' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}>{r}</button>
            ))}
            <div className="px-3 pb-1 pt-2 text-[10.5px] text-ink-muted">No login in this phase</div>
          </motion.div>)}</AnimatePresence>
      </div>
    </header>
  )
}

export function CoverageStrip() {
  const t = data.tender
  const { scrutinyDone } = useStore()
  return (
    <div className="no-print flex flex-wrap items-center gap-x-5 gap-y-1 px-6 pt-4 text-[12px] text-ink-muted">
      <span className="flex items-center gap-1.5"><FileText size={13} /> <b className="font-semibold text-ink dark:text-slate-200">Data coverage:</b></span>
      <span>Tender <b className="text-ink dark:text-slate-200">{t.number}</b> {t.segment ? ` · Seg ${t.segment} ${t.segmentName}` : t.kind ? ` · ${t.kind}` : ''}</span>
      <span>Bid due <b className="text-ink dark:text-slate-200">{t.bidDue}</b></span>
      <span><b className="text-ink dark:text-slate-200">{data.bidders.length}</b> bidders in scope · {data.docs.length - 1} documents indexed</span>
      <span>Last scrutiny run: <b className="text-ink dark:text-slate-200">{scrutinyDone ? 'just now' : 'not run yet'}</b></span>
    </div>
  )
}
