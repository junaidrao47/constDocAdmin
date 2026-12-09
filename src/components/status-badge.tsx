"use client";

import { Badge } from "@/components/ui/badge";
import { tOptional } from "@/lib/messages";
import { useLocale } from "@/lib/use-locale";
import { cn } from "@/lib/utils";

type Tone = "success" | "warning" | "danger" | "neutral";

/**
 * Colour per status across documents, quotations and invoices.
 *
 * The *set* of document statuses and the allowed transitions are owned by the API
 * (`GET /documents/statuses`) and drive the action buttons — never a hardcoded list.
 * Colours are not part of that contract, so this presentation map (tone) stays local.
 * Labels are bilingual via the `status.*` dictionary keys; an unknown status still
 * renders via the humanised fallback below.
 */
const TONES: Record<string, Tone> = {
  // documents
  pending: "neutral",
  under_review: "warning",
  approved: "success",
  submitted_to_government: "warning",
  rejected: "danger",
  expiring_soon: "warning",
  expired: "danger",
  // quotations
  draft: "neutral",
  sent: "warning",
  accepted: "success",
  converted: "success",
  cancelled: "neutral",
  // invoices
  issued: "neutral",
  partially_paid: "warning",
  paid: "success",
  overdue: "danger",
  // account lifecycle (PROJECT-BRIEF §11.1)
  pending_approval: "warning",
  suspended: "danger",
  // document phases (§11.5) — "rejected"/"approved" above are shared with documents
  not_started: "neutral",
  in_progress: "warning",
  completed: "success",
};

const TONE_CLASSES: Record<Tone, string> = {
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const locale = useLocale();
  const label = tOptional(locale, `status.${status}`) ?? status.replaceAll("_", " ");
  const tone = TONES[status] ?? "neutral";
  return (
    <Badge variant="outline" className={cn("border-transparent", TONE_CLASSES[tone], className)}>
      {label}
    </Badge>
  );
}
