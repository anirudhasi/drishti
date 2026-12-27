import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, FileText, Minus, Plus, ScanLine, Type } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Doc } from '../types'

export function DocViewer({ doc, page, boxes = [], quote, empty }: { doc?: Doc; page?: number; boxes?: number[][]; quote?: string; empty?: string }) {
  const [p, setP] = useState(page ?? 1)
  const [zoom, setZoom] = useState(1)
  const [loaded, setLoaded] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const imgBox = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => { setP(page ?? 1) }, [doc?.id, page])
  useEffect(() => { setLoaded(false) }, [doc?.id, p])
  // Long files: keep the open page in sight in the thumbnail strip.
  useEffect(() => {
    const s = strip.current, t = s?.children[p - 1] as HTMLElement | undefined
    if (s && t) s.scrollLeft = t.offsetLeft - s.offsetLeft - s.clientWidth / 2 + t.clientWidth / 2
  }, [doc?.id, p])
  const pg = doc?.pages.find(x => x.n === p)
  const showBoxes = p === (page ?? 1) ? boxes : []

  useEffect(() => {
    if (!loaded || !showBoxes.length || !scroller.current || !imgBox.current) return
    const h = imgBox.current.clientHeight
    const y = Math.min(...showBoxes.map(b => b[1])) * h
    scroller.current.scrollTo({ top: Math.max(0, y - scroller.current.clientHeight * 0.3), behavior: 'smooth' })
  }, [loaded, showBoxes, zoom])

  if (!doc || !pg) return (
    <div className="grid h-full place-items-center rounded-2xl border-2 border-dashed border-line bg-white/60 p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
      <div><FileText className="mx-auto text-slate-300" size={42} /><p className="mt-3 max-w-xs text-sm text-ink-muted">{empty ?? 'Select a parameter to open its evidence.'}</p></div>
    </div>)

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-slate-100 dark:border-slate-700 dark:bg-slate-950">
      <div className="flex items-center gap-2 border-b border-line bg-white px-3 py-2 text-[12px] dark:border-slate-700 dark:bg-slate-900">
        <FileText size={15} className="text-brand" />
        <span className="max-w-[45%] truncate font-semibold">{doc.label}</span>
        <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] ${pg.src === 'ocr' ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>{pg.src === 'ocr' ? <><ScanLine size={11} /> OCR scan</> : <><Type size={11} /> Text layer</>}</span>
        <div className="ml-auto flex items-center gap-1">
          <button className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setZoom(z => Math.max(.6, z - .2))}><Minus size={14} /></button>
          <span className="num w-10 text-center text-ink-muted">{Math.round(zoom * 100)}%</span>
          <button className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setZoom(z => Math.min(2.4, z + .2))}><Plus size={14} /></button>
          <span className="mx-1 h-4 w-px bg-line" />
          <button disabled={p <= 1} className="rounded p-1 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800" onClick={() => setP(p - 1)}><ChevronLeft size={15} /></button>
          <span className="num text-ink-muted">Page {p} / {doc.pageCount}</span>
          <button disabled={p >= doc.pages.length} className="rounded p-1 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800" onClick={() => setP(p + 1)}><ChevronRight size={15} /></button>
        </div>
      </div>
      <div ref={scroller} className="scroll-thin relative flex-1 overflow-auto p-4">
        <AnimatePresence mode="wait">
          <motion.div key={doc.id + p} initial={{ opacity: 0, y: 24, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: .35 }}
            ref={imgBox} className="relative mx-auto bg-white shadow-xl shadow-slate-900/10" style={{ width: `${zoom * 100}%`, maxWidth: zoom * 900 }}>
            {!loaded && <div className="shimmer absolute inset-0" style={{ aspectRatio: `${pg.w}/${pg.h}` }} />}
            <PageImg src={pg.img} onLoad={() => setLoaded(true)} className="block w-full select-none" style={{ aspectRatio: `${pg.w}/${pg.h}` }} />
            {loaded && showBoxes.map((b, i) => (
              <motion.div key={i} initial={{ opacity: 0, scale: 1.25 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: .25 + i * .08, type: 'spring', stiffness: 200 }}
                className="evidence-glow pointer-events-none absolute rounded-[3px] bg-amber-300/25"
                style={{ left: `${b[0] * 100 - .6}%`, top: `${b[1] * 100 - .4}%`, width: `${(b[2] - b[0]) * 100 + 1.2}%`, height: `${(b[3] - b[1]) * 100 + .8}%` }} />
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
      {quote && <div className="border-t border-line bg-amber-50 px-4 py-2 text-[12px] text-amber-900 dark:border-slate-700 dark:bg-amber-500/10 dark:text-amber-200"><b>Evidence:</b> “{quote}”</div>}
      {doc.pages.length > 1 && (
        <div ref={strip} className="scroll-thin flex gap-2 overflow-x-auto border-t border-line bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
          {doc.pages.map(x => (
            <button key={x.n} onClick={() => setP(x.n)} className={`relative shrink-0 overflow-hidden rounded border-2 ${x.n === p ? 'border-brand' : 'border-transparent opacity-70 hover:opacity-100'}`}>
              <PageImg src={x.img} className="h-14 w-10 object-cover object-top" style={x.img.includes('#') ? { height: '3.5rem', width: '2.5rem', aspectRatio: 'auto' } : undefined} lazy />
              {x.n === (page ?? 1) && boxes.length > 0 && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-amber-500" />}
            </button>))}
        </div>)}
    </div>
  )
}

// Page image. A "sheets/x.jpg#y,pw,ph,W,H" path points at one page inside a stacked sheet image.
function PageImg({ src, className, style, onLoad, lazy }: { src: string; className?: string; style?: CSSProperties; onLoad?: () => void; lazy?: boolean }) {
  const [file, frag] = src.split('#')
  if (!frag) return <img src={src} onLoad={onLoad} className={className} style={style} draggable={false} loading={lazy ? 'lazy' : undefined} />
  const [y, pw, ph, W, H] = frag.split(',').map(Number)
  return (
    <div className={`${className ?? ''} relative overflow-hidden`} style={{ ...style, aspectRatio: `${pw}/${ph}` }}>
      <img src={file} onLoad={onLoad} draggable={false} loading={lazy ? 'lazy' : undefined} className="absolute left-0 top-0 select-none"
        style={{ width: `${W / pw * 100}%`, maxWidth: 'none', height: 'auto', transform: `translateY(-${y / H * 100}%)` }} />
    </div>)
}
