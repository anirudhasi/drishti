// Bid evaluation sheets in the client's format (Book3.xlsx: CBA, TBA, Other).
// Built from the scrutiny findings, so they work for every tender.
import type { Bidder, CoverageRow, Finding, LowOcr, Parameter, StatusKey } from './types'
import { STATUS } from './status'
import { data, overall } from './store'

export interface Cell { text: string; status?: StatusKey }
export interface CbaRow { group?: string; label: string; cells: Cell[] }

type Eff = (f: Finding) => StatusKey
const dash = '—'
const find = (re: RegExp, cat?: string) => data.parameters.find(p => re.test(p.name) && (!cat || p.category === cat))
const P = () => ({
  turnover: find(/turnover/i), netWorth: find(/net worth/i), wc: find(/working capital/i), fs: find(/financial statements/i),
  ca: find(/CA certificates/i), form8: find(/Form 8/i), emd: find(/EMD|bid security/i), udyam: find(/Udyam/i),
  annex: find(/Annexure-I/i), poa: find(/power of attorney/i), form1: find(/^Form 1/i), decl: find(/Declarations/i),
  dev: find(/Deviation/i), gstin: find(/GSTIN/i), pan: find(/PAN consistency/i), tc: find(/Tech-comm/i),
  mfr: find(/manufacturer|fabricator/i), exp: find(/experience/i), comp: find(/completion|execution cert/i), sub: find(/submittal|specification/i),
})

function fcell(b: Bidder, p: Parameter | undefined, eff: Eff, field: 'extracted' | 'remark' | 'both' = 'both'): Cell {
  if (!p) return { text: dash }
  const f = data.findings.find(x => x.bidder === b.code && x.param === p.id)
  if (!f) return { text: 'Not checked' }
  const s = eff(f)
  const t = field === 'extracted' ? f.extracted : field === 'remark' ? f.remark : [f.extracted, f.remark].filter(Boolean).join('. ')
  return { text: `${STATUS[s].label}: ${t || dash}`, status: s }
}
const cr = (n?: number | null) => n == null ? dash : `₹${n.toFixed(2)} Cr`
const qualified = (b: Bidder, ps: (Parameter | undefined)[], eff: Eff): Cell => {
  const st = ps.filter(Boolean).map(p => data.findings.find(f => f.bidder === b.code && f.param === p!.id)).filter(Boolean).map(f => eff(f!))
  if (!st.length) return { text: 'Not checked' }
  if (st.some(s => s === 'mismatch' || s === 'missing')) return { text: 'Not qualified (as of now)', status: 'mismatch' }
  if (st.some(s => s === 'clarification' || s === 'manual')) return { text: 'Pending clarification / officer check', status: 'clarification' }
  return { text: 'Qualified', status: 'satisfied' }
}
const fileFor = (b: Bidder, re: RegExp) => (data.coverage ?? []).filter(c => c.bidder === b.code && re.test(c.file) && c.status !== 'other')

// Other buyers do not use IGL's forms, so their sheets are built from the tender's own rules.
const TONE: Record<string, StatusKey> = { good: 'satisfied', warn: 'clarification', bad: 'mismatch', info: 'manual' }
const result = (b: Bidder, eff: Eff): Cell => {
  const st = data.findings.filter(f => f.bidder === b.code).map(eff)
  const o = overall(st)
  return { text: o.label, status: st.length ? TONE[o.tone] : undefined }
}
const reasons = (b: Bidder, eff: Eff) => data.findings.filter(f => f.bidder === b.code && eff(f) !== 'satisfied' && eff(f) !== 'verified')
  .map(f => `${data.parameters.find(p => p.id === f.param)?.name}: ${f.extracted}`).join('\n')
function rulesCba(eff: Eff): { bidders: Bidder[]; rows: CbaRow[] } {
  const bs = data.bidders, p = P()
  const row = (label: string, fn: (b: Bidder) => Cell | string, group?: string): CbaRow => ({ group, label, cells: bs.map(b => { const c = fn(b); return typeof c === 'string' ? { text: c || dash } : c }) })
  const fy = [...new Set(bs.flatMap(b => b.fin?.turnover.map(t => t.fy) ?? []))].sort().reverse()
  const avg = (b: Bidder) => { const t = b.fin?.turnover ?? []; return t.length ? cr(t.reduce((a, x) => a + x.cr, 0) / t.length) : dash }
  const own = [p.turnover, p.netWorth]
  const cats = [...new Set(data.parameters.map(x => x.category))]
  return { bidders: bs, rows: [
    row('Name of bidder', b => b.name, 'Bidder'),
    row('Result', b => result(b, eff)),
    row('Turnover requirement', () => p.turnover?.expected ?? dash, `Turnover · ${p.turnover?.clause ?? ''}`),
    ...fy.map(y => row(`Turnover FY ${y}`, b => cr(b.fin?.turnover.find(t => t.fy === y)?.cr))),
    row('Average turnover', avg),
    row('Remark (turnover)', b => fcell(b, p.turnover, eff, 'remark')),
    row('Net worth requirement', () => p.netWorth?.expected ?? dash, `Net worth · ${p.netWorth?.clause ?? ''}`),
    row('Net worth, latest year', b => cr(b.fin?.netWorth)),
    row('Remark (net worth)', b => fcell(b, p.netWorth, eff, 'remark')),
    ...cats.flatMap(c => data.parameters.filter(x => x.category === c && !own.includes(x)).map((x, i) => row(`${x.name} (${x.clause})`, b => fcell(b, x, eff, 'remark'), i ? undefined : c))),
    row('PAN', b => b.pan || dash, 'Contact and registration'),
    row('GSTIN', b => b.gstin || dash),
    row('Udyam', b => b.udyam ? `${b.udyam} (${b.udyamCategory})` : dash),
    row('Address', b => b.profile?.address || dash),
    row('Firm type', b => b.profile?.firmType || b.firmType || dash),
    row('Directors / head', b => b.profile?.partners || dash),
    row('Phone', b => b.profile?.phone || dash),
    row('Email', b => b.profile?.email || dash),
  ] }
}

export function buildCba(eff: Eff): { bidders: Bidder[]; rows: CbaRow[] } {
  if (data.tender.org) return rulesCba(eff)
  const bs = data.bidders, p = P()
  const row = (label: string, fn: (b: Bidder) => Cell | string, group?: string): CbaRow => ({ group, label, cells: bs.map(b => { const c = fn(b); return typeof c === 'string' ? { text: c || dash } : c }) })
  const fy = [...new Set(bs.flatMap(b => b.fin?.turnover.map(t => t.fy) ?? []))].sort().reverse()
  const rows: CbaRow[] = [
    row('Name of bidder (as per e-tender portal)', b => b.name, 'Bidder'),
    row('Name check (Form 1 / PAN / GST)', b => fcell(b, p.pan, eff)),
    row('Bid reference (else NIL)', b => b.profile?.bidRef || 'NIL'),
    row('Observations from tech-comm sheet', b => fcell(b, p.tc, eff)),
    row('GST rate in unpriced SOR', b => b.profile?.gstRate != null ? `${b.profile.gstRate}% (HSN/SAC ${b.profile.hsn ?? dash})` : dash),
    row('Turnover requirement', () => p.turnover?.expected ?? dash, `Turnover · ${p.turnover?.clause ?? ''}`),
    ...fy.map(y => row(`Turnover FY ${y}`, b => cr(b.fin?.turnover.find(t => t.fy === y)?.cr))),
    row('Maximum turnover', b => b.fin?.turnover.length ? cr(Math.max(...b.fin.turnover.map(t => t.cr))) : dash),
    row('Remark (turnover)', b => fcell(b, p.turnover, eff, 'remark')),
    row('Net worth requirement', () => p.netWorth?.expected ?? dash, `Net worth · ${p.netWorth?.clause ?? ''}`),
    row('Net worth (positive / negative)', b => b.fin?.netWorth == null ? dash : `${cr(b.fin.netWorth)} (${b.fin.netWorth > 0 ? 'positive' : 'negative'})`),
    row('Remark (net worth)', b => fcell(b, p.netWorth, eff, 'remark')),
    row('Working capital requirement', () => p.wc?.expected ?? dash, `Working capital · ${p.wc?.clause ?? ''}`),
    row('Current assets (CA)', b => cr(b.fin?.ca)),
    row('Current liabilities (CL)', b => cr(b.fin?.cl)),
    row('Working capital (CA − CL + bank line of credit)', b => cr(b.fin?.wc)),
    row('Remark (working capital)', b => fcell(b, p.wc, eff, 'remark')),
    row('Audited financial statements', b => fcell(b, p.fs, eff)),
    row('EMD requirement', () => p.emd?.expected ?? dash, `EMD · ${p.emd?.clause ?? ''}`),
    row('EMD submitted / exemption', b => fcell(b, p.emd, eff)),
    row('Udyam (MSE exemption)', b => fcell(b, p.udyam, eff)),
    row('PAN', b => b.pan || dash, 'Statutory documents'),
    row('GST', b => fcell(b, p.gstin, eff)),
    row('Form 1 + PAN, GST copies, cancelled cheque', b => fcell(b, p.form1, eff)),
    row('Form 2 (deviations)', b => fcell(b, p.dev, eff), 'Forms'),
    row('Forms 3, 4, 5 (CA certified with UDIN)', b => fcell(b, p.ca, eff)),
    row('Forms 6, 7, 9, 10 (declarations)', b => fcell(b, p.decl, eff)),
    row('Form 8 (CA covering letter)', b => fcell(b, p.form8, eff)),
    row('Annexure I (bid security declaration)', b => fcell(b, p.annex, eff)),
    row('Annexure II (bank letter for working capital)', b => fileFor(b, /annex\w*[\s-]*(ii|2)\b|line of credit|bank letter/i).length ? 'Submitted' : 'Not submitted / not needed'),
    row('POA / board resolution', b => fcell(b, p.poa, eff)),
    row('Signed tender document & corrigendum', b => { const n = fileFor(b, /tender|corrigendum|nit/i).filter(c => c.status === 'nitcopy' || /corrigendum/i.test(c.file)); return n.length ? `Submitted (${n.map(c => c.file).join(', ')})` : 'Not found in the files' }),
    row('Holiday listing (IGL / BPCL / GAIL)', () => 'To check against IGL, BPCL and GAIL holiday lists'),
    row('RTBQ / pre-bid replies signed', b => fileFor(b, /rtbq|rtpbq|pre[\s-]?bid/i).length ? 'Submitted' : 'Not found in the files'),
    row('Qualified / not qualified (financial BEC)', b => qualified(b, [p.turnover, p.netWorth, p.wc, p.fs], eff), 'Result'),
    row('Address', b => b.profile?.address || dash, 'Contact'),
    row('Firm type', b => b.profile?.firmType || b.firmType || dash),
    row('Directors / partners', b => b.profile?.partners || dash),
    row('Phone', b => b.profile?.phone || dash),
    row('Email', b => b.profile?.email || dash),
  ]
  return { bidders: bs, rows }
}

const TBA_COLS = ['S. no', 'Bidder', 'Tender clause', 'Technical BEC requirement', 'Form 3 / Form 4 (CA certified)', 'PO / work order', 'Scope of referred PO vs BEC (AI comment)', 'Proof of execution', 'Other document (manufacturer proof)', 'Remarks (BEC)', 'SOR item quoted', 'Deviation (Form 2)', 'Scope of work accepted (Form 7, tech-comm)', 'Other technical requirement (spec vs quoted)', 'Remarks (overall)']
export const tbaCols = () => data.tender.org ? ['S. no', 'Bidder', 'Result', 'Open points', ...data.parameters.map(p => `${p.name} (${p.clause})`)] : TBA_COLS
export function buildTba(eff: Eff): Cell[][] {
  if (data.tender.org) return data.bidders.map((b, i) => [
    { text: String(i + 1) }, { text: b.name }, result(b, eff), { text: reasons(b, eff) || 'None' },
    ...data.parameters.map(p => fcell(b, p, eff, 'extracted')),
  ])
  const p = P(), tech = data.parameters.filter(x => x.category === 'Technical BEC')
  return data.bidders.map((b, i) => {
    const f = (x?: Parameter) => x && data.findings.find(y => y.bidder === b.code && y.param === x.id)
    const exp = f(p.exp)
    const bec = qualified(b, tech, eff)
    return [
      { text: String(i + 1) }, { text: b.name },
      { text: tech.map(t => t.clause).join('; ') || dash },
      { text: tech.map(t => `${t.name}: ${t.expected}`).join('\n') || dash },
      fcell(b, p.ca, eff),
      exp ? { text: exp.extracted || dash, status: eff(exp) } : { text: dash },
      exp ? { text: [exp.remark, exp.reasoning].filter(Boolean).join(' '), status: eff(exp) } : { text: dash },
      fcell(b, p.comp, eff),
      fcell(b, p.mfr, eff),
      bec,
      { text: b.profile ? (b.profile.sorQuoted ? `${b.profile.sorQuoted}${b.profile.hsn ? ` (HSN/SAC ${b.profile.hsn})` : ''}` : 'Not in files') : dash },
      fcell(b, p.dev, eff),
      { text: [fcell(b, p.decl, eff).text, fcell(b, p.tc, eff).text].join(' | '), status: fcell(b, p.decl, eff).status },
      fcell(b, p.sub, eff),
      qualified(b, [...tech, p.dev, p.decl], eff),
    ]
  })
}

export const otherRows = (): CoverageRow[] => (data.coverage ?? []).filter(r => r.status !== 'read')
export const lowLimit = () => data.tender.lowOcrLimit ?? 90
export const lowRows = (): LowOcr[] => data.lowOcr ?? []
const ckey = () => `drishti.other.${data.tender.number}`
export const loadComments = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(ckey()) || '{}') } catch { return {} } }
export const saveComments = (c: Record<string, string>) => localStorage.setItem(ckey(), JSON.stringify(c))
export const rowKey = (r: CoverageRow) => r.bidder + '|' + r.file
const bname = (c: string) => data.bidders.find(b => b.code === c)?.name ?? (c === 'IGL' || c === 'ORG' ? `${data.tender.org?.short ?? 'IGL'} tender folder` : c)
export { bname }
const COVLABEL: Record<string, string> = { read: 'Read fully', partial: 'Read in part', duplicate: 'Duplicate', nitcopy: 'Copy of NIT', other: 'Other tender', notneeded: 'Not needed', notread: 'Not read', notreceived: 'Not received' }

export async function downloadExcel(eff: Eff) {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  const { bidders, rows } = buildCba(eff)
  const cba: string[][] = [[`Commercial bid analysis (CBA) · ${data.tender.number}`], ['Parameter', ...bidders.map(b => b.name)]]
  rows.forEach(r => { if (r.group) cba.push([r.group.toUpperCase()]); cba.push([r.label, ...r.cells.map(c => c.text)]) })
  const s1 = XLSX.utils.aoa_to_sheet(cba); s1['!cols'] = [{ wch: 46 }, ...bidders.map(() => ({ wch: 42 }))]
  XLSX.utils.book_append_sheet(wb, s1, 'CBA')
  const tba = [[`Technical bid analysis (TBA) · ${data.tender.number}`], tbaCols(), ...buildTba(eff).map(r => r.map(c => c.text))]
  const s2 = XLSX.utils.aoa_to_sheet(tba); s2['!cols'] = tbaCols().map((_, i) => ({ wch: i === 0 ? 6 : i === 1 ? 28 : 40 }))
  XLSX.utils.book_append_sheet(wb, s2, 'TBA')
  const com = loadComments()
  const oth: (string | number)[][] = [[`Other documents · ${data.tender.number}`], ['1. Documents not referred in CBA / TBA, with dealing officer comment'], ['Bidder', 'File', 'Pages', 'Status', 'Why not used', 'Dealing officer comment']]
  otherRows().forEach(r => oth.push([bname(r.bidder), r.file, r.pages ?? '', COVLABEL[r.status], r.reason, com[rowKey(r)] ?? '']))
  oth.push([], [`2. Pages where OCR reading confidence is below ${lowLimit()}%`], ['Bidder', 'Document', 'Page', 'Average confidence %', 'Lines below 90%', 'Total lines'])
  lowRows().forEach(l => oth.push([bname(l.bidder), l.label, l.page, l.conf, l.lowLines, l.lines]))
  const s3 = XLSX.utils.aoa_to_sheet(oth); s3['!cols'] = [{ wch: 30 }, { wch: 44 }, { wch: 8 }, { wch: 14 }, { wch: 60 }, { wch: 40 }]
  XLSX.utils.book_append_sheet(wb, s3, 'Other')
  XLSX.writeFile(wb, `Bid_evaluation_${data.tender.number.replace(/[^\w]+/g, '_')}.xlsx`)
}
