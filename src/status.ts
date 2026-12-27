import type { StatusKey } from './types'
export const STATUS: Record<StatusKey, { label: string; short: string; color: string; bg: string; text: string; ring: string; rank: number }> = {
  verified:      { label: 'Verified', short: 'Verified', color: 'var(--color-st-verified)', bg: 'bg-emerald-50 dark:bg-emerald-500/10', text: 'text-emerald-700 dark:text-emerald-300', ring: 'ring-emerald-200', rank: 0 },
  satisfied:     { label: 'Satisfied', short: 'Satisfied', color: 'var(--color-st-satisfied)', bg: 'bg-green-50 dark:bg-green-500/10', text: 'text-green-700 dark:text-green-300', ring: 'ring-green-200', rank: 1 },
  mismatch:      { label: 'Mismatch', short: 'Mismatch', color: 'var(--color-st-mismatch)', bg: 'bg-red-50 dark:bg-red-500/10', text: 'text-red-700 dark:text-red-300', ring: 'ring-red-200', rank: 5 },
  missing:       { label: 'Missing / Expired', short: 'Missing', color: 'var(--color-st-missing)', bg: 'bg-rose-50 dark:bg-rose-500/10', text: 'text-rose-700 dark:text-rose-300', ring: 'ring-rose-200', rank: 4 },
  clarification: { label: 'Clarification Required', short: 'Clarify', color: 'var(--color-st-clar)', bg: 'bg-amber-50 dark:bg-amber-500/10', text: 'text-amber-700 dark:text-amber-300', ring: 'ring-amber-200', rank: 3 },
  manual:        { label: 'Manual Verification Required', short: 'Manual', color: 'var(--color-st-manual)', bg: 'bg-blue-50 dark:bg-blue-500/10', text: 'text-blue-700 dark:text-blue-300', ring: 'ring-blue-200', rank: 2 },
}
export const STATUS_ORDER: StatusKey[] = ['verified', 'satisfied', 'mismatch', 'missing', 'clarification', 'manual']
export const fmtINR = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 })
export const fmtCr = (n: number) => '₹' + (n / 1e7).toFixed(2) + ' Cr'

import type { Bidder } from './types'
import { data } from './store'
export const noPriceText = () => data.tender.noPrice ? 'price bid not in the files' : 'price bid not opened'
/** Sort key for price rank: bids not opened go last. */
export const priceKey = (b: Bidder) => !b.amountInclGst ? Number.MAX_SAFE_INTEGER : data.tender.priceBasis === 'amount' ? b.amountInclGst : b.quotedPct
/** Short price label: % vs estimate, or the amount when the tender has no published estimate. */
export const priceLabel = (b: Bidder) => !b.amountInclGst ? noPriceText() : data.tender.priceBasis === 'amount' ? fmtCr(b.amountInclGst) : `${(b.quotedPct * 100).toFixed(2)}%`
