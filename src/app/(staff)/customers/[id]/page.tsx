"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/phase-progress";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { t, tOptional, type Locale, type MessageKey } from "@/lib/messages";
import { useLocale } from "@/lib/use-locale";
import type { ManagerCustomerDetail } from "@/lib/types";

export default function CustomerDetailPage() {
  const locale = useLocale();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const query = useQuery({
    queryKey: ["manager-customer", id],
    queryFn: () => apiRequest<ManagerCustomerDetail>(`/manager/customers/${id}`),
    enabled: Boolean(id),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-4 p-5 sm:p-8">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="p-5 sm:p-8">
        <Button asChild variant="outline" size="sm" className="mb-4">
          <Link href="/customers">{t(locale, "scust.back")}</Link>
        </Button>
        <div role="alert" className="border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive">
          <p className="font-semibold">{errorMessage(query.error, t(locale, "scust.loadError"))}</p>
          <Button variant="outline" className="mt-4" onClick={() => void query.refetch()}>{t(locale, "table.retry")}</Button>
        </div>
      </div>
    );
  }

  const { customer, onboarding, subscriptions, documents, timeline } = query.data;

  return (
    <div className="p-5 sm:p-8">
      <Button asChild variant="outline" size="sm" className="mb-4">
        <Link href="/customers">{t(locale, "scust.backToList")}</Link>
      </Button>

      <PageHeader
        eyebrow={t(locale, "scust.eyebrow")}
        title={customer.name ?? customer.email}
        description={customer.email}
        actions={
          <div className="flex items-center gap-2">
            {onboarding.persona && <StatusBadge status={onboarding.persona} />}
            <StatusBadge status={customer.accountStatus} />
          </div>
        }
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t(locale, "scust.tab.overview")}</TabsTrigger>
          <TabsTrigger value="documents">{t(locale, "scust.tab.documents", { n: documents.length })}</TabsTrigger>
          <TabsTrigger value="timeline">{t(locale, "scust.tab.timeline")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-5 space-y-4">
          <Card>
            <CardContent className="p-5">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t(locale, "scust.onboarding")}</h2>
              {!onboarding.completed && (
                <p className="mb-3 text-xs text-warning">{t(locale, "scust.onboardingIncomplete")}</p>
              )}
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                <Field label={t(locale, "cust.col.persona")}>{onboarding.persona ? tOptional(locale, `status.${onboarding.persona}` as MessageKey) ?? onboarding.persona : "—"}</Field>
                <Field label={t(locale, "cust.f.legalName")}>{onboarding.legalName ?? "—"}</Field>
                <Field label={t(locale, "cust.f.contact")}>{onboarding.contactName ?? "—"}</Field>
                <Field label={t(locale, "cust.f.phone")}>{onboarding.phone ?? customer.phone ?? "—"}</Field>
                <Field label={t(locale, "cust.f.location")}>{[onboarding.city, onboarding.state].filter(Boolean).join(", ") || "—"}</Field>
                <Field label={t(locale, "scust.preferredLanguage")}>{customer.preferredLocale}</Field>
                <Field label={t(locale, "cust.f.notificationEmails")}>
                  {onboarding.notificationEmails.length ? onboarding.notificationEmails.join(", ") : "—"}
                </Field>
                <Field label={t(locale, "scust.needs")}>{onboarding.needs.length ? onboarding.needs.join(", ") : "—"}</Field>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {t(locale, "scust.subscriptions")}
              </h2>
              {subscriptions.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t(locale, "scust.noSubscriptions")}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {subscriptions.map((s) => (
                    <li key={s.id} className="flex items-center justify-between py-2 text-sm">
                      <span className="text-muted-foreground">
                        {formatDate(s.startDate)} → {formatDate(s.endDate)}
                      </span>
                      <StatusBadge status={s.status} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents" className="mt-5">
          {documents.length === 0 ? (
            <p className="border border-border bg-card p-10 text-center text-sm text-muted-foreground">
              {t(locale, "scust.noDocuments")}
            </p>
          ) : (
            <div className="space-y-3">
              {documents.map((doc) => (
                <Card key={doc.id}>
                  <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{doc.fileName}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t(locale, "scust.target", { date: formatDate(doc.targetDate) })}
                      </p>
                    </div>
                    <div className="sm:w-56">
                      <ProgressBar progress={doc.progress} />
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={doc.status} />
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/documents/${doc.id}`}>{t(locale, "staff.cust.open")}</Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="timeline" className="mt-5">
          {timeline.length === 0 ? (
            <p className="border border-border bg-card p-10 text-center text-sm text-muted-foreground">
              {t(locale, "scust.noActivity")}
            </p>
          ) : (
            <Card>
              <CardContent className="p-5">
                <ol className="space-y-4">
                  {timeline.map((entry, index) => (
                    <li key={`${entry.documentId}-${entry.at}-${index}`} className="flex gap-3 text-sm">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                      <div>
                        <p>
                          <span className="font-medium">
                            {t(locale, entry.type === "phase" ? "scust.phase" : "scust.document")}
                          </span>{" "}
                          {entry.fromStatus ? `${humanize(entry.fromStatus, locale)} → ` : ""}
                          {humanize(entry.toStatus, locale)}
                        </p>
                        {entry.note && <p className="text-muted-foreground">{entry.note}</p>}
                        <p className="text-xs text-muted-foreground">{formatDate(entry.at)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function humanize(value: string, locale: Locale): string {
  return tOptional(locale, `status.${value}` as MessageKey) ?? value.replaceAll("_", " ");
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  );
}
