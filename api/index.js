// Drishti backend: one Vercel function routing all /api/* calls.
import { neon } from '@neondatabase/serverless'
import Anthropic from '@anthropic-ai/sdk'
import { createHash, randomUUID } from 'node:crypto'

export const config = { maxDuration: 300 }

const sql = globalThis.__drishtiSql || neon(process.env.DATABASE_URL)
const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5'
const CATS = ['Technical BEC', 'Financial BEC', 'EMD & MSME', 'Documents', 'Statutory', 'Commercial']
const STATUSES = ['verified', 'satisfied', 'mismatch', 'missing', 'clarification', 'manual']

export const tokenFor = (code) => createHash('sha256').update(`${code}:drishti-v1`).digest('hex')

function send(res, code, body) { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(body)) }
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  const chunks = []; for await (const c of req) chunks.push(c)
  const s = Buffer.concat(chunks).toString('utf8'); return s ? JSON.parse(s) : {}
}
function authed(req) {
  const code = process.env.ACCESS_CODE; if (!code) return true
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)drishti=([a-f0-9]+)/)
  return !!m && m[1] === tokenFor(code)
}

// ---------- Claude ----------
// Official SDK + structured outputs (JSON schema), streaming, server-side fallbacks.
let _client
const client = () => (_client ||= new Anthropic())
function strict(schema) {
  if (Array.isArray(schema)) return schema.map(strict)
  if (!schema || typeof schema !== 'object') return schema
  const out = {}
  for (const [k, v] of Object.entries(schema)) out[k] = (k === 'properties' ? Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, strict(pv)])) : strict(v))
  if (out.type === 'object' && out.properties) { out.additionalProperties = false; out.required = Object.keys(out.properties) }
  return out
}
async function claude({ system, content, tool, maxTokens = 32000 }) {
  const stream = client().beta.messages.stream({
    model: MODEL, max_tokens: maxTokens, system,
    thinking: { type: 'adaptive' },
    output_config: { effort: process.env.CLAUDE_EFFORT || 'medium', format: { type: 'json_schema', schema: strict(tool.input_schema) } },
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    messages: [{ role: 'user', content }],
  })
  const msg = await stream.finalMessage()
  if (msg.stop_reason === 'refusal') throw new Error('The AI declined to process these documents. Try again or review them manually.')
  if (msg.stop_reason === 'max_tokens') throw new Error('The AI answer was too long and got cut off. Try fewer documents at once.')
  const text = msg.content.filter(c => c.type === 'text').map(c => c.text).join('')
  try { return JSON.parse(text) } catch { throw new Error('The AI returned an unreadable answer. Please retry.') }
}

// ---------- deterministic checks ----------
const GST_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export function gstinValid(g) {
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g || '')) return false
  let sum = 0
  for (let i = 0; i < 14; i++) { const v = GST_CHARS.indexOf(g[i]) * (i % 2 ? 2 : 1); sum += Math.floor(v / 36) + (v % 36) }
  return GST_CHARS[(36 - (sum % 36)) % 36] === g[14]
}
const PAN_TYPE = { P: 'Individual / proprietor', C: 'Company', F: 'Firm / partnership', H: 'HUF', A: 'AOP', T: 'Trust', B: 'BOI', L: 'Local authority', J: 'Artificial juridical person', G: 'Government' }
function statutoryChecks(b) {
  const checks = []
  const pan = (b.pan || '').toUpperCase(), gst = (b.gstin || '').toUpperCase()
  if (gst) {
    const ok = gstinValid(gst)
    checks.push({ kind: 'GSTIN', result: ok ? 'pass' : 'fail', detail: ok ? `${gst}: format and checksum valid (state code ${gst.slice(0, 2)})` : `${gst}: format or checksum is invalid`, demo: false })
    checks.push({ kind: 'GSTIN', result: 'warn', detail: 'Live GST portal status check needs a GSP account (not yet connected)', demo: true })
  }
  if (pan) {
    const ok = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)
    checks.push({ kind: 'PAN', result: ok ? 'pass' : 'fail', detail: ok ? `${pan}: valid format, holder type ${PAN_TYPE[pan[3]] || 'unknown'}` : `${pan}: invalid format`, demo: false })
    if (gst) checks.push({ kind: 'PAN', result: gst.slice(2, 12) === pan ? 'pass' : 'fail', detail: gst.slice(2, 12) === pan ? 'PAN matches the PAN inside the GSTIN' : `PAN inside GSTIN is ${gst.slice(2, 12)}, not ${pan}`, demo: false })
  }
  if (b.udyam) checks.push({ kind: 'Udyam', result: /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(b.udyam) ? 'pass' : 'fail', detail: `${b.udyam}: ${/^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(b.udyam) ? 'valid number format' : 'not a valid Udyam number'} · live registry lookup needs an API account`, demo: false })
  return checks
}

// ---------- evidence boxes: match a quote to stored text lines ----------
const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
function boxesFor(lines, quote) {
  if (!lines?.length || !quote) return []
  const q = norm(quote); if (q.length < 4) return []
  const qWords = new Set(q.split(' ').filter(w => w.length > 2))
  const scored = lines.map(l => { const t = norm(l.t); if (!t) return { l, s: 0 }; if (q.includes(t) && t.length > 8) return { l, s: 1 }; const w = t.split(' ').filter(x => x.length > 2); if (!w.length) return { l, s: 0 }; const hit = w.filter(x => qWords.has(x)).length; return { l, s: hit / Math.max(w.length, 3) } })
  const good = scored.filter(x => x.s >= 0.6).slice(0, 4)
  return good.map(x => x.l.b)
}

// ---------- dataset assembly ----------
async function loadTender(id) {
  const [t] = await sql`SELECT * FROM tenders WHERE id = ${id}`
  return t
}
function emptyDataset(t) {
  return {
    tender: { number: t.number, title: t.title || '', segment: t.segment || '', segmentName: t.location || '', estimate: Number(t.estimate) || 0, issued: '', bidDue: t.bid_due || '', priceOpening: '', biddersSubmitted: 0, priceBidsOpened: 0, sourceDocs: [] },
    parameters: [], bidders: [], docs: [], findings: [], insights: [], generatedAt: new Date().toISOString(),
  }
}
async function datasetFor(t) {
  const ds = t.dataset || emptyDataset(t)
  const docs = await sql`SELECT d.id, d.bidder, d.label, d.type, d.page_count, COALESCE(json_agg(json_build_object('n', p.n, 'w', p.w, 'h', p.h, 'src', p.src) ORDER BY p.n) FILTER (WHERE p.n IS NOT NULL), '[]') AS pages FROM docs d LEFT JOIN pages p ON p.doc_id = d.id WHERE d.tender_id = ${t.id} GROUP BY d.id ORDER BY d.created_at`
  ds.docs = docs.map(d => ({ id: d.bidder === 'NIT' ? 'NIT' : d.id, realId: d.id, bidder: d.bidder, label: d.label, type: d.type, pageCount: d.page_count || d.pages.length, pages: d.pages.map(p => ({ n: p.n, w: p.w, h: p.h, src: p.src, img: `/api/page?doc=${d.id}&n=${p.n}` })) }))
  ds.tender.sourceDocs = ds.docs.filter(d => d.bidder === 'NIT').map(d => ({ name: d.label, pages: d.pageCount, role: 'NIT' }))
  return ds
}
async function saveDataset(id, ds) { await sql`UPDATE tenders SET dataset = ${JSON.stringify(ds)}::jsonb, updated_at = now() WHERE id = ${id}` }

// ---------- AI: NIT reading ----------
const NIT_KEYS = /eligib|qualif|bec|turnover|net ?worth|working capital|experience|similar work|emd|earnest|bid security|msme|mse|udyam|micro|small enterprise|annexure|form[ -]?\d|power of attorney|gst|pan\b|declaration|undertaking|udin|chartered accountant|tech.?comm|bank guarantee|integrity pact/i
const PARAM_TOOL = {
  name: 'save_parameter_master', description: 'Save the eligibility / scrutiny parameters extracted from the NIT.',
  input_schema: {
    type: 'object', required: ['tender', 'parameters'], properties: {
      tender: { type: 'object', properties: { number: { type: 'string' }, title: { type: 'string' }, issued: { type: 'string' }, bidDue: { type: 'string' }, estimate: { type: 'number' } } },
      parameters: {
        type: 'array', items: {
          type: 'object', required: ['name', 'category', 'clause', 'page', 'quote', 'expected', 'ruleType', 'rule', 'evidenceSources', 'mandatory', 'confidence'], properties: {
            name: { type: 'string', description: 'Short name, e.g. "Annual turnover"' },
            category: { type: 'string', enum: CATS },
            clause: { type: 'string', description: 'Clause reference, e.g. "IFB 7.2(a)" or "Form 5"' },
            page: { type: 'integer', description: 'NIT page number where the rule is stated' },
            quote: { type: 'string', description: 'Exact words copied from that page that state the rule (one line or sentence)' },
            expected: { type: 'string', description: 'What the bidder must show, in plain words with numbers' },
            ruleType: { type: 'string', description: 'Threshold, Presence, Presence + format, Alternative, Composite, Registry lookup, Field validation…' },
            rule: { type: 'string', description: 'Machine-style rule expression' },
            evidenceSources: { type: 'string', description: 'Which bid documents prove it' },
            mandatory: { type: 'boolean' }, confidence: { type: 'number' },
          },
        },
      },
    },
  },
}
async function extractNit(t, ds) {
  const nit = await sql`SELECT d.id FROM docs d WHERE d.tender_id = ${t.id} AND d.bidder = 'NIT' ORDER BY created_at`
  if (!nit.length) throw new Error('Upload the NIT first')
  const pages = await sql`SELECT doc_id, n, text, src FROM pages WHERE doc_id = ANY(${nit.map(d => d.id)}) ORDER BY doc_id, n`
  const withText = pages.map(p => { let lines = []; try { lines = JSON.parse(p.text || '[]') } catch { /* */ } return { ...p, lines, plain: lines.map(l => l.t).join('\n') } })
  let picked = withText.filter(p => p.plain.length > 40 && NIT_KEYS.test(p.plain))
  if (picked.length < 8) picked = withText.filter(p => p.plain.length > 40)
  let budget = 380000; const chunks = []
  for (const p of picked) { const s = p.plain.slice(0, 6000); if (budget - s.length < 0) break; budget -= s.length; chunks.push(`<page doc="${p.doc_id}" n="${p.n}">\n${s}\n</page>`) }
  if (!chunks.length) throw new Error('The NIT has no readable text layer. Upload a text PDF of the NIT.')
  const out = await claude({
    system: 'You are a senior contracts & procurement officer at an Indian city gas distribution company. You read tender documents (NIT / IFB / ITB / forms) and turn the bidder eligibility and document requirements into a precise checklist for bid scrutiny. Be exact with numbers, dates and clause numbers. Use only what the NIT says.',
    content: [{ type: 'text', text: `Here are the relevant pages of the NIT for tender ${t.number}.\n\n${chunks.join('\n\n')}\n\nExtract 12 to 20 scrutiny parameters covering: technical BEC (experience), financial BEC (turnover, net worth, working capital), EMD / bid security and MSE exemption (Udyam), required declarations and forms, power of attorney, statutory (GSTIN, PAN), and commercial terms (tech-comm). For each, give the page number shown in the <page n> tag and an exact quote from that page. Also fill the tender fields you can find.` }],
    tool: PARAM_TOOL,
  })
  const byKey = new Map(withText.map(p => [p.n, p]))
  ds.parameters = (out.parameters || []).map((p, i) => ({
    id: `P${String(i + 1).padStart(2, '0')}`, name: p.name, category: CATS.includes(p.category) ? p.category : 'Documents', clause: p.clause, nitPage: p.page,
    nitBoxes: boxesFor(byKey.get(p.page)?.lines, p.quote), mandatory: p.mandatory !== false, expected: p.expected, ruleType: p.ruleType, rule: p.rule,
    evidenceSources: p.evidenceSources, confidence: Math.max(0, Math.min(1, p.confidence ?? 0.85)),
  }))
  const tf = out.tender || {}
  Object.assign(ds.tender, { title: ds.tender.title || tf.title || '', issued: tf.issued || ds.tender.issued, bidDue: ds.tender.bidDue || tf.bidDue || '', estimate: ds.tender.estimate || tf.estimate || 0 })
  return ds
}

// ---------- AI: bid scrutiny for one bidder ----------
const FIND_TOOL = {
  name: 'save_scrutiny', description: 'Save the scrutiny result for this bidder.',
  input_schema: {
    type: 'object', required: ['bidder', 'findings'], properties: {
      bidder: { type: 'object', properties: { name: { type: 'string' }, firmType: { type: 'string' }, gstin: { type: 'string', description: 'Only the 15-character GSTIN the bidder declared, no other words. Empty if none.' }, pan: { type: 'string', description: 'Only the 10-character PAN, no other words.' }, udyam: { type: 'string', description: 'Only the Udyam number like UDYAM-XX-00-0000000.' }, udyamCategory: { type: 'string' }, msmeDeclared: { type: 'string' }, emdDeclared: { type: 'string' } } },
      findings: {
        type: 'array', items: {
          type: 'object', required: ['param', 'status', 'extracted', 'remark', 'confidence', 'reasoning'], properties: {
            param: { type: 'string', description: 'Parameter id, e.g. P03' },
            status: { type: 'string', enum: STATUSES },
            extracted: { type: 'string', description: 'What the bidder submitted, with values' },
            remark: { type: 'string', description: 'One or two plain sentences for the officer' },
            confidence: { type: 'number' },
            evidenceDoc: { type: 'string', description: 'doc id from the <doc id> tag where the evidence is' },
            evidencePage: { type: 'integer' },
            quote: { type: 'string', description: 'Exact words from that page' },
            reasoning: { type: 'string', description: 'Why this status, step by step, short' },
            query: { type: 'string', description: 'Clarification to send to the bidder, if status is clarification or missing' },
          },
        },
      },
      insights: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['high', 'medium', 'info'] }, title: { type: 'string' }, text: { type: 'string' }, param: { type: 'string' } } } },
    },
  },
}
async function scrutinize(t, ds, bidder) {
  const docs = await sql`SELECT id, label, type FROM docs WHERE tender_id = ${t.id} AND bidder = ${bidder} ORDER BY created_at`
  if (!docs.length) throw new Error('No documents for this bidder')
  const pages = await sql`SELECT doc_id, n, text, src, encode(img, 'base64') AS img FROM pages WHERE doc_id = ANY(${docs.map(d => d.id)}) ORDER BY doc_id, n`
  const content = []; let imgBudget = 24; let txtBudget = 260000
  const linesBy = new Map()
  for (const d of docs) {
    content.push({ type: 'text', text: `<doc id="${d.id}" name="${d.label}">` })
    for (const p of pages.filter(x => x.doc_id === d.id)) {
      let lines = []; try { lines = JSON.parse(p.text || '[]') } catch { /* */ }
      linesBy.set(`${d.id}|${p.n}`, lines)
      const plain = lines.map(l => l.t).join('\n')
      if (plain.length > 60) { const s = plain.slice(0, 5000); if (txtBudget > s.length) { txtBudget -= s.length; content.push({ type: 'text', text: `<page n="${p.n}">\n${s}\n</page>` }) } }
      else if (imgBudget > 0 && p.img) { imgBudget--; content.push({ type: 'text', text: `<page n="${p.n}" scanned="true">` }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.img.replace(/\s/g, '') } }) }
      else content.push({ type: 'text', text: `<page n="${p.n}" skipped="true"/>` })
    }
    content.push({ type: 'text', text: '</doc>' })
  }
  const params = ds.parameters.map(p => `${p.id} | ${p.name} | ${p.clause} | expected: ${p.expected} | proof: ${p.evidenceSources}`).join('\n')
  content.push({ type: 'text', text: `Tender ${t.number}. Bidder folder "${bidder}".\n\nParameter master (approved):\n${params}\n\nCheck every parameter against the documents above. Status rules: satisfied = document meets the rule; mismatch = document present but breaks the rule (wrong tender number, below threshold, expired, wrong format); missing = required document not found; clarification = present but unclear, incomplete, or inconsistent; manual = cannot judge from these pages (skipped or unreadable). Use verified only for statutory parameters where numbers are internally consistent. Also catch anything unusual (documents for another tender, stamp papers bought by someone else, placeholders, old dates, mismatched addresses or names). Give one finding per parameter.` })
  const out = await claude({ system: 'You are a meticulous bid scrutiny officer at an Indian city gas distribution company. You check bidder documents against the NIT parameter master and quote exact evidence. You never invent documents. If a page was skipped you say manual.', content, tool: FIND_TOOL })
  const b = out.bidder || {}
  const prev = ds.bidders.find(x => x.code === bidder)
  const bid = { code: bidder, name: b.name || prev?.name || bidder, rank: prev?.rank || '—', quotedPct: prev?.quotedPct ?? 0, amountInclGst: prev?.amountInclGst ?? 0, firmType: b.firmType || '', gstin: ((b.gstin || '').toUpperCase().match(/[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]/) || [b.gstin || ''])[0], pan: ((b.pan || '').toUpperCase().match(/[A-Z]{5}[0-9]{4}[A-Z]/) || [b.pan || ''])[0], msmeDeclared: b.msmeDeclared || '', emdDeclared: b.emdDeclared || '', udyam: ((b.udyam || '').toUpperCase().match(/UDYAM-[A-Z]{2}-\d{2}-\d{7}/) || [b.udyam || ''])[0] || undefined, udyamCategory: b.udyamCategory || undefined, folder: 'full', docCount: docs.length, pastQueries: prev?.pastQueries || [] }
  ds.bidders = [...ds.bidders.filter(x => x.code !== bidder), bid]
  const checks = statutoryChecks(bid)
  const found = new Map((out.findings || []).map(f => [f.param, f]))
  const findings = ds.parameters.map(p => {
    const f = found.get(p.id)
    if (!f) return { bidder, param: p.id, status: 'manual', extracted: 'Not assessed', expected: p.expected, remark: 'Drishti could not assess this parameter; please check manually.', confidence: 0, reasoning: 'No result returned for this parameter.', checks: [] }
    const evDoc = docs.find(d => d.id === f.evidenceDoc)
    let status = STATUSES.includes(f.status) ? f.status : 'manual'
    const isStat = p.category === 'Statutory'
    const myChecks = isStat ? checks.filter(c => /gst/i.test(p.name) ? c.kind === 'GSTIN' : /pan/i.test(p.name) ? c.kind === 'PAN' : true) : /udyam|mse|msme/i.test(p.name) ? checks.filter(c => c.kind === 'Udyam') : []
    if (isStat && myChecks.some(c => c.result === 'fail')) status = 'mismatch'
    else if (isStat && status === 'satisfied' && myChecks.length && myChecks.filter(c => !c.demo).every(c => c.result === 'pass')) status = 'verified'
    return {
      bidder, param: p.id, status, extracted: f.extracted, expected: p.expected, remark: f.remark, confidence: Math.max(0, Math.min(1, f.confidence ?? 0.7)), reasoning: f.reasoning, query: f.query || undefined, checks: myChecks,
      evidence: evDoc && f.evidencePage ? { doc: evDoc.id, page: f.evidencePage, quote: f.quote || '', boxes: boxesFor(linesBy.get(`${evDoc.id}|${f.evidencePage}`), f.quote) } : undefined,
    }
  })
  ds.findings = [...ds.findings.filter(x => x.bidder !== bidder), ...findings]
  ds.insights = [...ds.insights.filter(x => x.bidder !== bidder), ...(out.insights || []).slice(0, 3).map((x, i) => ({ id: `${bidder}-${i}`, severity: ['high', 'medium', 'info'].includes(x.severity) ? x.severity : 'info', title: `${bid.name}: ${x.title}`, text: x.text, bidder, param: ds.parameters.some(p => p.id === x.param) ? x.param : undefined }))]
  ds.tender.biddersSubmitted = ds.bidders.length
  return ds
}

// ---------- workflow (decisions, audit) ----------
async function workflow(tid) {
  const [st] = await sql`SELECT * FROM state WHERE tender_id = ${tid}`
  const dec = await sql`SELECT * FROM decisions WHERE tender_id = ${tid}`
  const au = await sql`SELECT * FROM audit WHERE tender_id = ${tid} ORDER BY id DESC LIMIT 500`
  return {
    masterApproved: !!st?.master_approved, scrutinyDone: !!st?.scrutiny_done,
    decisions: Object.fromEntries(dec.map(d => [`${d.bidder}|${d.param}`, { action: d.action, status: d.status, reason: d.reason || undefined, at: d.at }])),
    audit: au.map(a => ({ id: String(a.id), at: a.at, role: a.role, bidder: a.bidder, param: a.param, action: a.action, from: a.from_status || undefined, to: a.to_status || undefined, reason: a.reason || undefined })),
  }
}

// ---------- router ----------
export default async function handler(req, res) {
  const url = new URL(req.url, 'http://x')
  const route = url.searchParams.get('__route')
  const path = (route != null && url.pathname.startsWith('/api/index') ? route : url.pathname.replace(/^\/api\/?/, '')).replace(/^\/|\/$/g, '')
  const seg = path.split('/')
  try {
    if (path === 'login' && req.method === 'POST') {
      const { code } = await readBody(req)
      if (!process.env.ACCESS_CODE || code !== process.env.ACCESS_CODE) return send(res, 401, { error: 'Wrong access code' })
      res.setHeader('set-cookie', `drishti=${tokenFor(code)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`)
      return send(res, 200, { ok: true })
    }
    if (path === 'health') { let db = false; try { await sql`SELECT 1`; db = true } catch { /* */ } let aiOk = null; if (url.searchParams.get('deep')) { try { await client().models.retrieve(MODEL); aiOk = true } catch (e) { aiOk = String(e?.status || e?.message || 'error') } } return send(res, 200, { ok: true, db, aiOk, ai: !!process.env.ANTHROPIC_API_KEY, model: MODEL, signedIn: authed(req) }) }
    if (!authed(req)) return send(res, 401, { error: 'Not signed in' })

    if (path === 'page') {
      const [p] = await sql`SELECT encode(img, 'base64') AS b64 FROM pages WHERE doc_id = ${url.searchParams.get('doc')} AND n = ${Number(url.searchParams.get('n'))}`
      if (!p) return send(res, 404, { error: 'No page' })
      res.statusCode = 200; res.setHeader('content-type', 'image/jpeg'); res.setHeader('cache-control', 'private, max-age=86400'); return res.end(Buffer.from(p.b64, 'base64'))
    }

    if (path === 'tenders' && req.method === 'GET') {
      const rows = await sql`SELECT t.id, t.number, t.title, t.segment, t.location, t.status, t.created_at, (SELECT count(*) FROM docs d WHERE d.tender_id = t.id)::int AS files, COALESCE(jsonb_array_length(t.dataset->'parameters'), 0) AS params, COALESCE(jsonb_array_length(t.dataset->'bidders'), 0) AS bidders FROM tenders t ORDER BY t.created_at DESC`
      return send(res, 200, rows)
    }
    if (path === 'tenders' && req.method === 'POST') {
      const b = await readBody(req); const id = randomUUID()
      if (!b.number) return send(res, 400, { error: 'Tender number is required' })
      await sql`INSERT INTO tenders (id, number, title, segment, location, estimate, bid_due, kind) VALUES (${id}, ${b.number}, ${b.title || ''}, ${b.segment || ''}, ${b.location || ''}, ${Number(b.estimate) || 0}, ${b.bidDue || ''}, ${b.kind || ''})`
      const t = await loadTender(id); await saveDataset(id, emptyDataset(t))
      await sql`INSERT INTO audit (tender_id, role, bidder, param, action, reason) VALUES (${id}, ${b.role || 'Dealing Officer'}, '-', ${b.number}, 'create-tender', 'Tender created')`
      return send(res, 200, { id })
    }

    if (seg[0] === 'tenders' && seg[1]) {
      const tid = seg[1]; const action = seg[2]
      // workflow endpoints work for every tender id, including the built-in pilot
      if (action === 'workflow') return send(res, 200, await workflow(tid))
      if (action === 'decide' && req.method === 'POST') {
        const b = await readBody(req)
        await sql`INSERT INTO decisions (tender_id, bidder, param, action, status, reason, role) VALUES (${tid}, ${b.bidder}, ${b.param}, ${b.action}, ${b.status}, ${b.reason || null}, ${b.role}) ON CONFLICT (tender_id, bidder, param) DO UPDATE SET action = EXCLUDED.action, status = EXCLUDED.status, reason = EXCLUDED.reason, role = EXCLUDED.role, at = now()`
        await sql`INSERT INTO audit (tender_id, role, bidder, param, action, from_status, to_status, reason) VALUES (${tid}, ${b.role}, ${b.bidder}, ${b.param}, ${b.action}, ${b.from || null}, ${b.status}, ${b.reason || null})`
        return send(res, 200, await workflow(tid))
      }
      if (action === 'state' && req.method === 'POST') {
        const b = await readBody(req)
        await sql`INSERT INTO state (tender_id, master_approved, scrutiny_done) VALUES (${tid}, ${!!b.masterApproved}, ${!!b.scrutinyDone}) ON CONFLICT (tender_id) DO UPDATE SET master_approved = EXCLUDED.master_approved, scrutiny_done = EXCLUDED.scrutiny_done`
        if (b.audit) await sql`INSERT INTO audit (tender_id, role, bidder, param, action, reason) VALUES (${tid}, ${b.role}, ${b.audit.bidder || '-'}, ${b.audit.param || '-'}, ${b.audit.action}, ${b.audit.reason || null})`
        return send(res, 200, await workflow(tid))
      }
      if (action === 'reset' && req.method === 'POST') {
        await sql`DELETE FROM decisions WHERE tender_id = ${tid}`; await sql`DELETE FROM audit WHERE tender_id = ${tid}`; await sql`DELETE FROM state WHERE tender_id = ${tid}`
        return send(res, 200, await workflow(tid))
      }

      const t = await loadTender(tid)
      if (!t) return send(res, 404, { error: 'Tender not found' })
      if (!action && req.method === 'GET') return send(res, 200, await datasetFor(t))
      if (!action && req.method === 'DELETE') { await sql`DELETE FROM tenders WHERE id = ${tid}`; await sql`DELETE FROM decisions WHERE tender_id = ${tid}`; await sql`DELETE FROM audit WHERE tender_id = ${tid}`; await sql`DELETE FROM state WHERE tender_id = ${tid}`; return send(res, 200, { ok: true }) }

      if (action === 'docs' && req.method === 'POST') {
        const b = await readBody(req); const id = randomUUID().replace(/-/g, '').slice(0, 12)
        await sql`INSERT INTO docs (id, tender_id, bidder, bidder_name, label, type, page_count) VALUES (${id}, ${tid}, ${b.bidder}, ${b.bidderName || null}, ${b.label}, ${b.type || 'Document'}, ${b.pageCount || 0})`
        return send(res, 200, { id })
      }
      if (action === 'pages' && req.method === 'POST') {
        const b = await readBody(req)
        const [d] = await sql`SELECT id FROM docs WHERE id = ${b.doc} AND tender_id = ${tid}`
        if (!d) return send(res, 404, { error: 'Document not found' })
        for (const p of b.pages || []) {
          await sql`INSERT INTO pages (doc_id, n, img, w, h, src, text) VALUES (${b.doc}, ${p.n}, decode(${p.img}, 'base64'), ${p.w}, ${p.h}, ${p.src}, ${JSON.stringify(p.lines || [])}) ON CONFLICT (doc_id, n) DO UPDATE SET img = EXCLUDED.img, w = EXCLUDED.w, h = EXCLUDED.h, src = EXCLUDED.src, text = EXCLUDED.text`
        }
        return send(res, 200, { ok: true })
      }
      if (action === 'extract-nit' && req.method === 'POST') {
        const ds = await extractNit(t, await datasetFor(t)); delete ds.docs
        await saveDataset(tid, ds); await sql`UPDATE tenders SET status = 'mapped' WHERE id = ${tid}`
        await sql`INSERT INTO audit (tender_id, role, bidder, param, action, reason) VALUES (${tid}, 'Drishti AI', '-', '-', 'extract', ${`${ds.parameters.length} parameters read from the NIT`})`
        return send(res, 200, await datasetFor(await loadTender(tid)))
      }
      if (action === 'scrutinize' && req.method === 'POST') {
        const b = await readBody(req)
        const cur = await datasetFor(t); if (!cur.parameters.length) return send(res, 400, { error: 'Read the NIT first' })
        const ds = await scrutinize(t, cur, b.bidder); delete ds.docs
        await saveDataset(tid, ds); await sql`UPDATE tenders SET status = 'scrutinised' WHERE id = ${tid}`
        await sql`INSERT INTO state (tender_id, scrutiny_done) VALUES (${tid}, true) ON CONFLICT (tender_id) DO UPDATE SET scrutiny_done = true`
        await sql`INSERT INTO audit (tender_id, role, bidder, param, action, reason) VALUES (${tid}, 'Drishti AI', ${b.bidder}, 'All', 'run', ${`AI scrutiny: ${ds.findings.filter(f => f.bidder === b.bidder).length} findings`})`
        return send(res, 200, await datasetFor(await loadTender(tid)))
      }
      if (action === 'bidder' && req.method === 'POST') {
        const b = await readBody(req); const ds = t.dataset || emptyDataset(t)
        ds.bidders = ds.bidders.map(x => x.code === b.code ? { ...x, ...b.patch } : x)
        const ranked = [...ds.bidders].filter(x => x.amountInclGst > 0).sort((a, c) => a.amountInclGst - c.amountInclGst); ranked.forEach((x, i) => { x.rank = `L${i + 1}` })
        await saveDataset(tid, ds); return send(res, 200, await datasetFor(await loadTender(tid)))
      }
    }
    return send(res, 404, { error: `No route ${req.method} /api/${path}` })
  } catch (e) {
    console.error(e)
    return send(res, 500, { error: String(e.message || e) })
  }
}
