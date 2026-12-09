// Client-side document reader: turns PDFs, images and spreadsheets into page images + text lines with boxes.
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { api } from './api'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export interface Line { t: string; b: number[] }
export interface PageOut { n: number; w: number; h: number; src: 'text' | 'ocr'; lines: Line[]; img: string }
const MAX_PAGES = 150
const TARGET_W = 1000

function canvasJpeg(c: HTMLCanvasElement) { return c.toDataURL('image/jpeg', 0.72).split(',')[1] }

async function pdfPages(file: File, onPage: (i: number, total: number) => void): Promise<PageOut[]> {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const total = Math.min(doc.numPages, MAX_PAGES); const out: PageOut[] = []
  for (let n = 1; n <= total; n++) {
    onPage(n, total)
    const page = await doc.getPage(n)
    const base = page.getViewport({ scale: 1 })
    const vp = page.getViewport({ scale: TARGET_W / base.width })
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height)
    const ctx = c.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
    await page.render({ canvasContext: ctx, viewport: vp, canvas: c } as any).promise
    const tc = await page.getTextContent()
    // group text items into lines by baseline
    const rows: { y: number; items: { x: number; w: number; h: number; s: string }[] }[] = []
    for (const it of tc.items as any[]) {
      if (!it.str?.trim()) continue
      const [x, y] = [it.transform[4], it.transform[5]]; const h = Math.abs(it.transform[3]) || it.height || 8
      const row = rows.find(r => Math.abs(r.y - y) < h * 0.5)
      if (row) row.items.push({ x, w: it.width, h, s: it.str }); else rows.push({ y, items: [{ x, w: it.width, h, s: it.str }] })
    }
    const W = base.width, H = base.height
    const lines: Line[] = rows.sort((a, b) => b.y - a.y).map(r => {
      r.items.sort((a, b) => a.x - b.x)
      const x0 = r.items[0].x, x1 = Math.max(...r.items.map(i => i.x + i.w)), h = Math.max(...r.items.map(i => i.h))
      return { t: r.items.map(i => i.s).join(' ').replace(/\s+/g, ' ').trim(), b: [x0 / W, (H - r.y - h) / H, x1 / W, (H - r.y + h * 0.25) / H].map(v => Math.max(0, Math.min(1, +v.toFixed(4)))) }
    })
    const chars = lines.reduce((a, l) => a + l.t.length, 0)
    out.push({ n, w: c.width, h: c.height, src: chars > 200 ? 'text' : 'ocr', lines: chars > 200 ? lines : lines, img: canvasJpeg(c) })
  }
  return out
}

async function imagePage(file: File): Promise<PageOut[]> {
  const url = URL.createObjectURL(file)
  const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url })
  const s = Math.min(1, 1400 / img.width); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url)
  return [{ n: 1, w: c.width, h: c.height, src: 'ocr', lines: [], img: canvasJpeg(c) }]
}

async function sheetPages(file: File): Promise<PageOut[]> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer())
  const out: PageOut[] = []
  wb.SheetNames.slice(0, 5).forEach((name, si) => {
    const rows: string[][] = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, blankrows: false }) as any
    const text = rows.slice(0, 80).map(r => r.map(v => String(v ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('  |  ')).filter(Boolean)
    const lh = 22, W = 1200, H = Math.max(400, 60 + text.length * lh)
    const c = document.createElement('canvas'); c.width = W; c.height = H
    const ctx = c.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#0b2a66'; ctx.font = '600 18px Inter, sans-serif'; ctx.fillText(`${file.name} · ${name}`, 24, 34)
    ctx.font = '13px Inter, sans-serif'; ctx.fillStyle = '#1e293b'
    const lines: Line[] = text.map((t, i) => { const y = 60 + i * lh; ctx.fillText(t.slice(0, 160), 24, y + 15); return { t, b: [24 / W, y / H, Math.min(1, (24 + t.length * 6.6) / W), (y + lh) / H] } })
    out.push({ n: si + 1, w: W, h: H, src: 'text', lines, img: canvasJpeg(c) })
  })
  return out
}

export function kindOf(name: string) {
  const n = name.toLowerCase()
  if (n.endsWith('.pdf')) return 'pdf'
  if (/\.(jpe?g|png|webp)$/.test(n)) return 'image'
  if (/\.(xlsx|xls|csv)$/.test(n)) return 'sheet'
  return null
}
export async function readFile(file: File, onPage: (i: number, total: number) => void = () => {}): Promise<PageOut[]> {
  const k = kindOf(file.name)
  if (k === 'pdf') return pdfPages(file, onPage)
  if (k === 'image') return imagePage(file)
  if (k === 'sheet') return sheetPages(file)
  return []
}

export function guessType(name: string) {
  const n = name.toLowerCase()
  const rules: [RegExp, string][] = [[/udyam|msme|mse|nsic/, 'Udyam / MSME'], [/annex(ure)?[- _]?(i|1)\b|bid security|declaration of bid/, 'Annexure-I'], [/poa|power of att|board resol/, 'Power of attorney'], [/form[ _-]?1\b|cheque/, 'Form 1'], [/form[ _-]?3|form[ _-]?4|work order|completion|experience/, 'Experience (Forms 3, 4)'], [/form[ _-]?5|turnover|net ?worth|working cap/, 'Financial (Form 5)'], [/form[ _-]?8/, 'Form 8'], [/form[ _-]?(6|7|9|10)|litigation|declaration/, 'Declarations'], [/balance ?sheet|\bbs\b|audit/, 'Balance sheet'], [/gst/, 'GST certificate'], [/\bpan\b/, 'PAN'], [/tech.?comm/, 'Tech-comm sheet'], [/sor|boq|price/, 'Price bid'], [/emd|bank guar/, 'EMD']]
  return rules.find(([r]) => r.test(n))?.[1] || 'Document'
}

// Upload one file: create the doc, then send pages in batches under the 4 MB request limit.
export async function uploadFile(tenderId: string, bidder: string, label: string, pages: PageOut[], type: string, bidderName?: string) {
  const { id } = await api<{ id: string }>(`/api/tenders/${tenderId}/docs`, { method: 'POST', body: JSON.stringify({ bidder, bidderName, label, type, pageCount: pages.length }) })
  let batch: PageOut[] = []; let size = 0
  const flush = async () => { if (!batch.length) return; await api(`/api/tenders/${tenderId}/pages`, { method: 'POST', body: JSON.stringify({ doc: id, pages: batch }) }); batch = []; size = 0 }
  for (const p of pages) {
    const s = p.img.length + JSON.stringify(p.lines).length
    if (size + s > 3_200_000) await flush()
    batch.push(p); size += s
  }
  await flush()
  return id
}
