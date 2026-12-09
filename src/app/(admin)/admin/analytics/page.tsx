"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, errorMessage } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { t, tOptional, type Locale, type MessageKey } from "@/lib/messages";
import type { AnalyticsOverview } from "@/lib/types";
import { useLocale } from "@/lib/use-locale";

/** Categorical series colours, all from the shared tokens (never raw hex in JSX). */
const PALETTE = [
  "var(--primary)",
  "var(--accent)",
  "var(--success)",
  "var(--warning)",
  "var(--destructive)",
  "var(--muted-foreground)",
];

function humanizeDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  const days = Math.floor(seconds / 86400);
  const hours = Math.round((seconds % 86400) / 3600);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h`;
  return `${Math.round(seconds / 60)}m`;
}

function humanizeStatus(value: string, locale: Locale): string {
  return (
    tOptional(locale, `status.${value}` as MessageKey) ??
    value.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase())
  );
}

function sum(rows: { count: number }[]): number {
  return rows.reduce((total, row) => total + row.count, 0);
}

export default function AdminAnalyticsPage() {
  const locale = useLocale();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Recharts' ResponsiveContainer needs a measured width; render it only after mount
  // so the server pass does not emit zero-size warnings or risk a hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const queryString = params.toString();

  const query = useQuery({
    queryKey: ["admin-analytics", queryString],
    queryFn: () => apiRequest<AnalyticsOverview>(`/admin/analytics/overview${queryString ? `?${queryString}` : ""}`),
  });

  const data = query.data;

  return (
    <div className="p-5 sm:p-8">
      <PageHeader
        eyebrow={t(locale, "an.eyebrow")}
        title={t(locale, "an.title")}
        description={t(locale, "an.description")}
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1">
              <Label htmlFor="from" className="text-xs">{t(locale, "an.from")}</Label>
              <Input id="from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="h-9 w-40" />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="to" className="text-xs">{t(locale, "an.to")}</Label>
              <Input id="to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="h-9 w-40" />
            </div>
            {(from || to) && (
              <Button variant="outline" size="sm" onClick={() => { setFrom(""); setTo(""); }}>
                {t(locale, "calc.qs.reset")}
              </Button>
            )}
          </div>
        }
      />

      {query.isError && (
        <div role="alert" className="border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive">
          <p className="font-semibold">{errorMessage(query.error, t(locale, "an.loadError"))}</p>
          <Button variant="outline" className="mt-4" onClick={() => void query.refetch()}>{t(locale, "table.retry")}</Button>
        </div>
      )}

      {query.isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}
          {Array.from({ length: 2 }).map((_, i) => <Skeleton key={`c${i}`} className="h-72 w-full sm:col-span-2" />)}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label={t(locale, "an.kpi.revenue")} value={formatMoney(data.revenue.total, data.revenue.currency)} />
            <Kpi label={t(locale, "an.kpi.registrations")} value={String(sum(data.registrationsOverTime))} />
            <Kpi label={t(locale, "an.kpi.avgPhase")} value={humanizeDuration(data.averagePhaseDurationSeconds)} />
            <Kpi
              label={t(locale, "an.kpi.pending")}
              value={String(data.customersByStatus.find((c) => c.status === "pending_approval")?.count ?? 0)}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title={t(locale, "an.chart.registrations")} empty={data.registrationsOverTime.length === 0} locale={locale}>
              {mounted && (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={data.registrationsOverTime.map((r) => ({ day: new Date(r.day).toLocaleDateString(locale === "es" ? "es-MX" : "en-GB", { day: "2-digit", month: "short" }), count: r.count }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                    <Tooltip contentStyle={{ fontSize: 12 }} />
                    <Area type="monotone" dataKey="count" name={t(locale, "an.series.registrations")} stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.18} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <ChartCard title={t(locale, "an.chart.docsByStatus")} empty={data.documentsByStatus.length === 0} locale={locale}>
              {mounted && (
                <CategoryBars locale={locale} rows={data.documentsByStatus.map((r) => ({ label: humanizeStatus(r.status, locale), count: r.count }))} />
              )}
            </ChartCard>

            <ChartCard title={t(locale, "an.chart.customersByStatus")} empty={data.customersByStatus.length === 0} locale={locale}>
              {mounted && (
                <CategoryBars locale={locale} rows={data.customersByStatus.map((r) => ({ label: humanizeStatus(r.status, locale), count: r.count }))} />
              )}
            </ChartCard>

            <ChartCard title={t(locale, "an.chart.quotationFunnel")} empty={data.quotationsFunnel.length === 0} locale={locale}>
              {mounted && (
                <CategoryBars locale={locale} rows={data.quotationsFunnel.map((r) => ({ label: humanizeStatus(r.status, locale), count: r.count }))} />
              )}
            </ChartCard>

            <ChartCard title={t(locale, "an.chart.docsWaiting")} empty={data.documentsWaitingPerManager.length === 0} locale={locale}>
              {mounted && (
                <CategoryBars locale={locale} rows={data.documentsWaitingPerManager.map((r) => ({ label: r.managerEmail, count: r.waiting }))} />
              )}
            </ChartCard>

            <ChartCard title={t(locale, "an.chart.emails")} empty={data.emails.length === 0} locale={locale}>
              {mounted && (
                <CategoryBars locale={locale} rows={data.emails.map((r) => ({ label: humanizeStatus(r.status, locale), count: r.count }))} />
              )}
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      </CardContent>
    </Card>
  );
}

function ChartCard({ title, empty, children, locale }: { title: string; empty: boolean; children: React.ReactNode; locale: Locale }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">{t(locale, "an.noData")}</p>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

/** A categorical bar chart that colours each bar from the shared token palette. */
function CategoryBars({ rows, locale }: { rows: { label: string; count: number }[]; locale: Locale }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={rows} margin={{ left: -10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" interval={0} angle={rows.length > 4 ? -20 : 0} textAnchor={rows.length > 4 ? "end" : "middle"} height={rows.length > 4 ? 60 : 30} />
        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
        <Tooltip contentStyle={{ fontSize: 12 }} cursor={{ fill: "var(--muted)" }} />
        <Bar dataKey="count" name={t(locale, "an.series.count")} radius={[4, 4, 0, 0]}>
          {rows.map((_, index) => (
            <Cell key={index} fill={PALETTE[index % PALETTE.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
