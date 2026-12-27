export type StatusKey = 'verified' | 'satisfied' | 'mismatch' | 'missing' | 'clarification' | 'manual'

export interface Tender {
  number: string; title: string; segment: string; segmentName: string; estimate: number
  issued: string; bidDue: string; priceOpening: string; biddersSubmitted: number; priceBidsOpened: number
  sourceDocs: { name: string; pages: number; role: string }[]
  /** 'amount' = no published estimate: show quoted amounts instead of % vs estimate */
  priceBasis?: 'pct' | 'amount'; kind?: string
  /** Buyer that issued the tender; IGL when not set */
  org?: { name: string; short: string }
  /** Short name for tiles and headings, when the last part of the number is not enough */
  shortNo?: string
  /** true = the price bids are not in the files received */
  noPrice?: boolean
  /** Pages below this average OCR confidence are listed for the officer (90 when not set) */
  lowOcrLimit?: number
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
  profile?: BidderProfile; fin?: BidderFin
}
export interface BidderProfile { bidRef?: string | null; registered?: string | null; address?: string | null; firmType?: string | null; partners?: string | null; phone?: string | null; email?: string | null; techComm?: boolean; sorQuoted?: string | null; hsn?: string; gstRate?: number }
export interface BidderFin { turnover: { fy: string; cr: number }[]; netWorth?: number | null; ca?: number; cl?: number; wc?: number | null }
export interface LowOcr { bidder: string; doc: string; label: string; page: number; conf: number; lowLines: number; lines: number }
export interface PageImg { n: number; img: string; src: 'text' | 'ocr'; w: number; h: number }
export interface Doc { id: string; bidder: string; label: string; type: string; pageCount: number; pages: PageImg[] }
export interface Check { kind: 'PAN' | 'GSTIN' | 'CIN' | 'Udyam'; result: 'pass' | 'fail' | 'warn'; detail: string; demo: boolean }
export interface Evidence { doc: string; page: number; boxes: number[][]; quote: string }
export interface Finding {
  bidder: string; param: string; status: StatusKey; extracted: string; expected: string
  remark: string; confidence: number; evidence?: Evidence; checks?: Check[]; reasoning: string; query?: string
}
export interface Insight { id: string; severity: 'high' | 'medium' | 'info'; title: string; text: string; bidder?: string; param?: string }
export type CoverageStatus = 'read' | 'partial' | 'duplicate' | 'nitcopy' | 'other' | 'notneeded' | 'notread' | 'notreceived'
export interface CoverageRow { bidder: string; file: string; pages: number | null; readPages: number | null; status: CoverageStatus; reason: string }
export interface Dataset { tender: Tender; parameters: Parameter[]; bidders: Bidder[]; docs: Doc[]; findings: Finding[]; insights: Insight[]; generatedAt: string; coverage?: CoverageRow[]; lowOcr?: LowOcr[] }
