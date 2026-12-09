"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { StatusBadge } from "@/components/status-badge";
import { apiRequest } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { t } from "@/lib/messages";
import { useLocale } from "@/lib/use-locale";
import type { Quotation, QuotationStatus } from "@/lib/types";

export default function StaffQuotationsPage() {
  const locale = useLocale();
  const client = useQueryClient();
  const quotations = useQuery({
    queryKey: ["staff-quotations"],
    queryFn: () => apiRequest<Quotation[]>("/agent/quotations"),
  });
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: QuotationStatus }) =>
      apiRequest(`/agent/quotations/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["staff-quotations"] }),
  });
  return (
    <div className="p-5 sm:p-8">
      <header className="mb-8 border-b border-border pb-5">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
          {t(locale, "staff.q.eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-semibold">{t(locale, "staff.q.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(locale, "staff.q.description")}
        </p>
      </header>
      <div className="overflow-x-auto border border-border bg-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-5 py-3">{t(locale, "quote.col.customer")}</th>
              <th className="px-5 py-3">{t(locale, "quote.col.total")}</th>
              <th className="px-5 py-3">{t(locale, "common.status")}</th>
              <th className="px-5 py-3 text-right">{t(locale, "staff.q.action")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(quotations.data ?? []).map((quotation) => (
              <tr key={quotation.id}>
                <td className="px-5 py-4">
                  {quotation.customer?.name ?? quotation.customer?.email ?? quotation.customerId}
                </td>
                <td className="px-5 py-4">
                  {formatMoney(quotation.totalPrice, quotation.currency)}
                </td>
                <td className="px-5 py-4">
                  <StatusBadge status={quotation.status} />
                </td>
                <td className="px-5 py-4 text-right">
                  {quotation.status === "draft" && (
                    <button
                      className="bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
                      onClick={() => update.mutate({ id: quotation.id, status: "sent" })}
                    >
                      {t(locale, "quote.act.sent")}
                    </button>
                  )}
                  {quotation.status === "sent" && (
                    <button
                      className="bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
                      onClick={() => update.mutate({ id: quotation.id, status: "under_review" })}
                    >
                      {t(locale, "quote.act.under_review")}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {quotations.isError && (
        <p className="mt-5 text-sm text-destructive">{t(locale, "staff.q.loadError")}</p>
      )}
    </div>
  );
}
