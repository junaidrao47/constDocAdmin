import { t, type Locale, type MessageKey } from "./messages";
import type { QuotationStatus } from "./types";

/**
 * The legal moves, mirroring `FLOW` in
 * apps/api/src/modules/quotations/quotation-status.ts. An illegal move is a 409 from
 * the API, so offering one is offering a button that cannot work.
 *
 * The admin screen previously hardcoded two of these moves and omitted the rest,
 * which left reject, cancel and expire reachable only through a database client.
 */
export const QUOTATION_TRANSITIONS: Record<QuotationStatus, QuotationStatus[]> = {
  draft: ["sent", "rejected", "cancelled"],
  sent: ["under_review", "accepted", "rejected", "expired", "cancelled"],
  under_review: ["accepted", "rejected", "expired"],
  accepted: ["converted"],
  rejected: [],
  expired: [],
  converted: [],
  cancelled: [],
};

/** Every status, for a filter dropdown. */
export const QUOTATION_STATUSES = Object.keys(QUOTATION_TRANSITIONS) as QuotationStatus[];

export function statusLabel(status: QuotationStatus, locale: Locale): string {
  return t(locale, `status.${status}` as MessageKey);
}

/** The button wording for a move, so "Send" reads better than "Mark as sent". */
const ACTION_KEYS: Partial<Record<QuotationStatus, MessageKey>> = {
  sent: "quote.act.sent",
  under_review: "quote.act.under_review",
  accepted: "quote.act.accepted",
  rejected: "quote.act.rejected",
  expired: "quote.act.expired",
  converted: "quote.act.converted",
  cancelled: "quote.act.cancelled",
};

export function transitionLabel(to: QuotationStatus, locale: Locale): string {
  const key = ACTION_KEYS[to];
  return key ? t(locale, key) : statusLabel(to, locale);
}

/** A move that destroys value and cannot be undone gets the destructive treatment. */
export function isDestructive(to: QuotationStatus): boolean {
  return to === "rejected" || to === "cancelled" || to === "expired";
}
