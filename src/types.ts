export type StatusKey = 'verified' | 'satisfied' | 'mismatch' | 'missing' | 'clarification' | 'manual'

export interface Tender {
  number: string; title: string; segment: string; segmentName: string; estimate: number
  issued: string; bidDue: string; priceOpening: string; biddersSubmitted: number; priceBidsOpened: number
  sourceDocs: { name: string; pages: number; role: string }[]
}
export interface Parameter {
  id: string; name: string; category: 'Technical BEC' | 'Financial BEC' | 'EMD & MSME' | 'Documents' | 'Statutory' | 'Commercial'
  clause: string; nitPage: number; nitBoxes: number[][]; mandatory: boolean
  expected: string; ruleType: string; rule: string; evidenceSources: string; confidence: number
}
export interface PastQuery { date: string; kind: 'TQ' | 'CQ'; text: string }
export interface Bidder {
  code: string; name: string; rank: string; quotedPct: number; amountInclGst: number
  firmType: string; gstin: string; pan: string; msmeDeclared: string; emdDeclared: string
  udyam?: string; udyamCategory?: string; folder: 'full' | 'partial' | 'none'; docCount: number
  pastQueries: PastQuery[]
}
export interface PageImg { n: number; img: string; src: 'text' | 'ocr'; w: number; h: number }
export interface Doc { id: string; bidder: string; label: string; type: string; pageCount: number; pages: PageImg[] }
export interface Check { kind: 'PAN' | 'GSTIN' | 'CIN' | 'Udyam'; result: 'pass' | 'fail' | 'warn'; detail: string; demo: boolean }
export interface Evidence { doc: string; page: number; boxes: number[][]; quote: string }
export interface Finding {
  bidder: string; param: string; status: StatusKey; extracted: string; expected: string
  remark: string; confidence: number; evidence?: Evidence; checks?: Check[]; reasoning: string; query?: string
}
export interface Insight { id: string; severity: 'high' | 'medium' | 'info'; title: string; text: string; bidder?: string; param?: string }
export interface Dataset { tender: Tender; parameters: Parameter[]; bidders: Bidder[]; docs: Doc[]; findings: Finding[]; insights: Insight[]; generatedAt: string }
