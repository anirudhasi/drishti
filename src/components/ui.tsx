import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import type { StatusKey } from '../types'
import { STATUS } from '../status'

export function StatusPill({ s, size = 'md' }: { s: StatusKey; size?: 'sm' | 'md' }) {
  const m = STATUS[s]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full ${m.bg} ${m.text} ${size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'} font-medium whitespace-nowrap`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />
      {size === 'sm' ? m.short : m.label}
    </span>
  )
}
export function Dot({ s, className = '' }: { s: StatusKey; className?: string }) {
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${className}`} style={{ background: STATUS[s].color }} />
}
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>
}
export function SectionTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <div>
        <h3 className="text-[15px] font-semibold text-ink dark:text-slate-100">{title}</h3>
        {sub && <p className="mt-0.5 text-xs text-ink-muted">{sub}</p>}
      </div>
      {right}
    </div>
  )
}
export function Kpi({ label, value, sub, icon, tone = 'brand', delay = 0 }: { label: string; value: ReactNode; sub?: string; icon: ReactNode; tone?: 'brand' | 'amber' | 'red' | 'green' | 'blue' | 'slate'; delay?: number }) {
  const tones: Record<string, string> = { brand: 'text-brand', amber: 'text-amber-500', red: 'text-red-500', green: 'text-emerald-500', blue: 'text-blue-500', slate: 'text-slate-400' }
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: .35 }} className="card relative p-4">
      <div className="flex items-start justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{label}</span>
        <span className={tones[tone]}>{icon}</span>
      </div>
      <div className="num mt-2 text-[28px] font-semibold leading-none text-ink dark:text-white">{value}</div>
      {sub && <div className="mt-2 text-xs text-ink-muted">{sub}</div>}
    </motion.div>
  )
}
export function Button({ children, onClick, variant = 'primary', className = '', disabled, title }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'ghost' | 'outline' | 'danger' | 'amber'; className?: string; disabled?: boolean; title?: string }) {
  const v: Record<string, string> = {
    primary: 'bg-brand text-white hover:bg-blue-700 shadow-sm shadow-blue-600/20',
    ghost: 'text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800',
    outline: 'border border-line bg-white text-ink hover:border-brand hover:text-brand dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    amber: 'bg-amber-500 text-white hover:bg-amber-600',
  }
  return <button title={title} disabled={disabled} onClick={onClick} className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition disabled:opacity-40 ${v[variant]} ${className}`}>{children}</button>
}
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-white/40 bg-white/15 px-1.5 py-px font-mono text-[10px]">{children}</kbd>
}
