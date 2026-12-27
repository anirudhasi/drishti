import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import raw from './data/dataset.json'
import rawCm18730 from './data/dataset_cm18730.json'
import rawHtMaker from './data/dataset_htmaker.json'
import type { Dataset, Finding, StatusKey } from './types'
import { api, isServer } from './api'

const pilot = raw as unknown as Dataset
// Live binding: views read the active tender's dataset through `data`.
export let data: Dataset = pilot
export const PILOT = 'pilot'
/** Tenders that ship with the app (pre-computed data, no server needed). */
export const BUILTIN: Record<string, Dataset> = { [PILOT]: pilot, cm18730: rawCm18730 as unknown as Dataset, htmaker: rawHtMaker as unknown as Dataset }
export const isBuiltin = (id: string) => id in BUILTIN

export type View = 'command' | 'mapper' | 'board' | 'cockpit' | 'reports' | 'evaluation' | 'files' | 'audit'
export type Role = 'Dealing Officer' | 'C&P Reviewer' | 'Administrator'
export interface AuditEntry { id: string; at: string; role: Role | string; bidder: string; param: string; action: string; from?: StatusKey; to?: StatusKey; reason?: string }
export interface Decision { action: 'accept' | 'override' | 'query'; status: StatusKey; reason?: string; at: string }
export interface TenderRow { id: string; number: string; title: string; segment: string; location: string; status: string; files: number; params: number; bidders: number }
interface Workflow { masterApproved: boolean; scrutinyDone: boolean; decisions: Record<string, Decision>; audit: AuditEntry[] }

interface Store {
  view: View; go: (v: View, opts?: { bidder?: string; param?: string }) => void
  bidder: string; setBidder: (b: string) => void
  param: string; setParam: (p: string) => void
  role: Role; setRole: (r: Role) => void
  dark: boolean; setDark: (d: boolean) => void
  masterApproved: boolean; approveMaster: () => void
  scrutinyDone: boolean; setScrutinyDone: (d: boolean) => void
  decisions: Record<string, Decision>; decide: (f: Finding, d: Omit<Decision, 'at'>) => void
  audit: AuditEntry[]
  effective: (f: Finding) => StatusKey
  reset: () => void
  server: boolean; online: boolean
  tenders: TenderRow[]; refreshTenders: () => Promise<void>
  active: string; setActive: (id: string) => void
  rev: number; loading: boolean
  applyDataset: (ds: Dataset) => void; reload: () => Promise<void>
}
const Ctx = createContext<Store | null>(null)
const KEY = 'drishti-demo-v1'
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
const persist = (o: object) => { try { localStorage.setItem(KEY, JSON.stringify(o)) } catch { /* storage blocked */ } }
const EMPTY: Workflow = { masterApproved: false, scrutinyDone: false, decisions: {}, audit: [] }

export function StoreProvider({ children }: { children: ReactNode }) {
  const saved = load()
  const [view, setView] = useState<View>('command')
  const [bidder, setBidder] = useState<string>('000466')
  const [param, setParam] = useState<string>(pilot.parameters[0].id)
  const [role, setRole] = useState<Role>(saved.role || 'Dealing Officer')
  const [dark, setDark] = useState<boolean>(!!saved.dark)
  // Offline copies keep one workflow per built-in tender (older copies saved a single 'local' one for the pilot).
  const [localBy, setLocalBy] = useState<Record<string, Workflow>>(() => ({ ...(saved.local ? { [PILOT]: saved.local } : {}), ...(saved.localBy || {}) }))
  const [wf, setWf] = useState<Workflow>(localBy[PILOT] ? { ...EMPTY, ...localBy[PILOT] } : EMPTY)
  const [server, setServer] = useState(false)
  const [online, setOnline] = useState(false)
  const [tenders, setTenders] = useState<TenderRow[]>([])
  const [active, setActiveId] = useState<string>(PILOT)
  const [rev, setRev] = useState(0)
  const [loading, setLoading] = useState(false)

  useEffect(() => { document.documentElement.classList.toggle('dark', dark) }, [dark])
  useEffect(() => { if (!server) setLocalBy(m => ({ ...m, [active]: wf })) }, [wf, server, active])
  useEffect(() => { persist({ role, dark, localBy: server ? undefined : localBy }) }, [role, dark, localBy, server])

  const refreshTenders = useCallback(async () => { try { setTenders(await api('/api/tenders')) } catch { /* offline */ } }, [])
  const loadWorkflow = useCallback(async (id: string) => { try { setWf(await api(`/api/tenders/${id}/workflow`)) } catch { /* keep */ } }, [])

  useEffect(() => {
    isServer().then(ok => {
      setServer(ok); setOnline(ok)
      if (ok) { refreshTenders(); loadWorkflow(PILOT) }
    })
  }, [refreshTenders, loadWorkflow])

  const applyDataset = useCallback((ds: Dataset) => {
    data = ds
    if (ds.parameters.length) setParam(p => ds.parameters.some(x => x.id === p) ? p : ds.parameters[0].id)
    if (ds.bidders.length) setBidder(b => ds.bidders.some(x => x.code === b) ? b : ds.bidders[0].code)
    setRev(r => r + 1)
  }, [])

  const loadTender = useCallback(async (id: string) => {
    if (isBuiltin(id)) { applyDataset(BUILTIN[id]); if (server) await loadWorkflow(id); else setWf(localBy[id] ? { ...EMPTY, ...localBy[id] } : EMPTY); return }
    setLoading(true)
    try { applyDataset(await api(`/api/tenders/${id}`)); await loadWorkflow(id) } finally { setLoading(false) }
  }, [applyDataset, loadWorkflow, server, localBy])

  const post = useCallback(async (path: string, body: object) => {
    if (!server) return
    try { setWf(await api(`/api/tenders/${active}/${path}`, { method: 'POST', body: JSON.stringify(body) })) } catch (e) { console.error(e) }
  }, [server, active])
  const localAudit = (e: Omit<AuditEntry, 'id' | 'at' | 'role'>) => setWf(w => ({ ...w, audit: [{ id: crypto.randomUUID(), at: new Date().toISOString(), role, ...e }, ...w.audit] }))

  const store = useMemo<Store>(() => ({
    view, go: (v, o) => { if (o?.bidder) setBidder(o.bidder); if (o?.param) setParam(o.param); setView(v); window.scrollTo(0, 0) },
    bidder, setBidder, param, setParam, role, setRole, dark, setDark,
    masterApproved: wf.masterApproved,
    approveMaster: () => {
      setWf(w => ({ ...w, masterApproved: true }))
      if (server) post('state', { masterApproved: true, scrutinyDone: wf.scrutinyDone, role, audit: { action: 'approve-master' } })
      else localAudit({ bidder: '-', param: '-', action: 'approve-master' })
    },
    scrutinyDone: wf.scrutinyDone,
    setScrutinyDone: (d) => {
      setWf(w => ({ ...w, scrutinyDone: d }))
      if (server) post('state', { masterApproved: wf.masterApproved, scrutinyDone: d, role, audit: d ? { action: 'run', bidder: 'All', param: 'All' } : undefined })
      else if (d) localAudit({ bidder: 'All', param: 'All', action: 'run' })
    },
    decisions: wf.decisions,
    decide: (f, d) => {
      const k = f.bidder + '|' + f.param
      const prev = wf.decisions[k]?.status ?? f.status
      setWf(w => ({ ...w, decisions: { ...w.decisions, [k]: { ...d, at: new Date().toISOString() } } }))
      if (server) post('decide', { bidder: f.bidder, param: f.param, action: d.action, status: d.status, reason: d.reason, role, from: prev })
      else localAudit({ bidder: f.bidder, param: f.param, action: d.action, from: prev, to: d.status, reason: d.reason })
    },
    audit: wf.audit,
    effective: (f) => wf.decisions[f.bidder + '|' + f.param]?.status ?? f.status,
    reset: () => { setWf(EMPTY); if (server) post('reset', {}) },
    server, online,
    tenders, refreshTenders,
    active, setActive: (id) => { setActiveId(id); setView('command'); window.scrollTo(0, 0); loadTender(id) },
    rev, loading, applyDataset,
    reload: () => loadTender(active),
  }), [view, bidder, param, role, dark, wf, server, online, tenders, refreshTenders, active, rev, loading, applyDataset, loadTender, post])
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
export const useStore = () => useContext(Ctx)!

/** Buyer of the open tender. */
export const buyer = () => data.tender.org ?? { name: 'Indraprastha Gas Limited', short: 'IGL' }
export const shortNo = () => data.tender.shortNo ?? data.tender.number.split('/').pop()!
export const findingsFor = (b: string) => data.findings.filter(f => f.bidder === b)
export const findingOf = (b: string, p: string) => data.findings.find(f => f.bidder === b && f.param === p)
export const bidderOf = (c: string) => data.bidders.find(b => b.code === c)!
export const paramOf = (id: string) => data.parameters.find(p => p.id === id)!
export const docOf = (id: string) => data.docs.find(d => d.id === id)
export function overall(statuses: StatusKey[]): { label: string; tone: 'good' | 'warn' | 'bad' | 'info' } {
  if (!statuses.length) return { label: 'Not scrutinised', tone: 'info' }
  if (statuses.some(s => s === 'mismatch')) return { label: 'Not qualified', tone: 'bad' }
  if (statuses.some(s => s === 'missing' || s === 'clarification')) return { label: 'Clarification pending', tone: 'warn' }
  if (statuses.some(s => s === 'manual')) return { label: 'Verification pending', tone: 'info' }
  return { label: 'Qualified', tone: 'good' }
}
