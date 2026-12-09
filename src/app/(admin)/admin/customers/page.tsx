"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { DataTable, type Column } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/api";
import { messageForError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { t, type Locale, type MessageKey } from "@/lib/messages";
import { useListQuery } from "@/lib/use-list-query";
import { useLocale } from "@/lib/use-locale";
import type {
  AccountStatus,
  AdminCustomer,
  AdminCustomerList,
  ManagerCustomerDetail,
  ManagerSummary,
} from "@/lib/types";

const TABS: { status: AccountStatus; labelKey: MessageKey; emptyKey: MessageKey }[] = [
  { status: "pending_approval", labelKey: "cust.tab.pending", emptyKey: "cust.emptyPending" },
  { status: "approved", labelKey: "cust.tab.approved", emptyKey: "cust.emptyApproved" },
  { status: "suspended", labelKey: "cust.tab.suspended", emptyKey: "cust.emptySuspended" },
];

/** A count badge per tab, asked with pageSize=1 so only the total matters. */
function useStatusCount(status: AccountStatus) {
  return useQuery({
    queryKey: ["admin-customers", "count", status],
    queryFn: () =>
      apiRequest<AdminCustomerList>(`/admin/customers?status=${status}&page=1&pageSize=1`),
    select: (data) => data.total,
  });
}

export default function AdminCustomersPage() {
  const client = useQueryClient();
  const locale = useLocale();
  const [tab, setTab] = useState<AccountStatus>("pending_approval");
  const [search, setSearch] = useState("");

  const counts: Record<AccountStatus, ReturnType<typeof useStatusCount>> = {
    pending_approval: useStatusCount("pending_approval"),
    approved: useStatusCount("approved"),
    suspended: useStatusCount("suspended"),
  };

  const list = useListQuery<AdminCustomer>({
    key: "admin-customers",
    path: "/admin/customers",
    pageSize: 20,
    filters: { status: tab, search: search.trim() || undefined },
  });

  const managers = useQuery({
    queryKey: ["admin-managers"],
    queryFn: () => apiRequest<ManagerSummary[]>("/admin/managers"),
  });
  const managerById = useMemo(
    () => new Map((managers.data ?? []).map((m) => [m.id, m])),
    [managers.data],
  );

  const [approving, setApproving] = useState<AdminCustomer | null>(null);
  const [suspending, setSuspending] = useState<AdminCustomer | null>(null);
  const [reactivating, setReactivating] = useState<AdminCustomer | null>(null);
  const [reassigning, setReassigning] = useState<AdminCustomer | null>(null);

  function refresh() {
    void client.invalidateQueries({ queryKey: ["admin-customers"] });
  }

  const suspend = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/customers/${id}/suspend`, { method: "POST" }),
    onSuccess: () => {
      toast.success(t(locale, "cust.toast.suspended"));
      setSuspending(null);
      refresh();
    },
  });
  const reactivate = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/customers/${id}/reactivate`, { method: "POST" }),
    onSuccess: () => {
      toast.success(t(locale, "cust.toast.reactivated"));
      setReactivating(null);
      refresh();
    },
  });

  const managerName = (id: string | null) => {
    if (!id) return "—";
    const m = managerById.get(id);
    return m ? (m.name ?? m.email) : t(locale, "cust.assigned");
  };

  const columns: Column<AdminCustomer>[] = [
    {
      id: "account",
      header: t(locale, "quote.col.customer"),
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name ?? t(locale, "quote.unnamed")}</p>
          <p className="text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
    },
    {
      id: "persona",
      header: t(locale, "cust.col.persona"),
      hideBelow: "md",
      cell: (row) => (row.persona ? <StatusBadge status={row.persona} /> : <span className="text-muted-foreground">—</span>),
    },
    {
      id: "city",
      header: t(locale, "cust.col.city"),
      hideBelow: "lg",
      cell: (row) => row.city ?? <span className="text-muted-foreground">—</span>,
    },
    {
      id: "manager",
      header: t(locale, "cust.col.manager"),
      hideBelow: "md",
      cell: (row) => <span className="text-sm">{managerName(row.managerId)}</span>,
    },
    {
      id: "registered",
      header: t(locale, "cust.col.registered"),
      hideBelow: "sm",
      cell: (row) => <span className="text-muted-foreground">{formatDate(row.createdAt)}</span>,
    },
  ];

  return (
    <div className="p-5 sm:p-8">
      <PageHeader
        eyebrow={t(locale, "cust.eyebrow")}
        title={t(locale, "cust.title")}
        description={t(locale, "cust.description")}
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {TABS.map((item) => {
          const count = counts[item.status].data;
          const active = tab === item.status;
          return (
            <button
              key={item.status}
              type="button"
              onClick={() => setTab(item.status)}
              className={
                active
                  ? "rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
                  : "rounded-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
              }
            >
              {t(locale, item.labelKey)}
              {count !== undefined && (
                <span className={active ? "ml-2 opacity-80" : "ml-2 text-muted-foreground"}>({count})</span>
              )}
            </button>
          );
        })}
        <Input
          aria-label={t(locale, "cust.searchAria")}
          placeholder={t(locale, "cust.searchPlaceholder")}
          className="ml-auto w-full sm:w-64"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <DataTable
        columns={columns}
        state={list}
        rowKey={(row) => row.id}
        noun={locale === "es" ? "cliente" : "customer"}
        nounPlural={locale === "es" ? "clientes" : "customers"}
        emptyMessage={t(locale, TABS.find((item) => item.status === tab)?.emptyKey ?? "cust.emptyPending")}
        actions={(row) => (
          <div className="flex justify-end gap-2">
            {row.accountStatus === "pending_approval" && (
              <Button size="sm" onClick={() => setApproving(row)}>
                {t(locale, "cust.approve")}
              </Button>
            )}
            {row.accountStatus === "approved" && (
              <>
                <Button size="sm" variant="outline" onClick={() => setReassigning(row)}>
                  {t(locale, "cust.reassign")}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setSuspending(row)}>
                  {t(locale, "cust.suspend")}
                </Button>
              </>
            )}
            {row.accountStatus === "suspended" && (
              <Button size="sm" onClick={() => setReactivating(row)}>
                {t(locale, "cust.reactivate")}
              </Button>
            )}
          </div>
        )}
      />

      {approving && (
        <ApproveDialog
          customer={approving}
          managers={managers.data ?? []}
          locale={locale}
          onOpenChange={(open) => !open && setApproving(null)}
          onApproved={() => {
            setApproving(null);
            refresh();
            void client.invalidateQueries({ queryKey: ["admin-managers"] });
          }}
        />
      )}

      {reassigning && (
        <ReassignDialog
          customer={reassigning}
          managers={managers.data ?? []}
          locale={locale}
          onOpenChange={(open) => !open && setReassigning(null)}
          onDone={() => {
            setReassigning(null);
            refresh();
            void client.invalidateQueries({ queryKey: ["admin-managers"] });
          }}
        />
      )}

      <ConfirmDialog
        open={suspending !== null}
        onOpenChange={(open) => !open && setSuspending(null)}
        title={t(locale, "cust.suspendTitle")}
        description={t(locale, "cust.suspendDesc", {
          who: suspending?.name ?? suspending?.email ?? t(locale, "cust.thisCustomer"),
        })}
        confirmLabel={t(locale, "cust.suspend")}
        variant="destructive"
        isPending={suspend.isPending}
        error={suspend.error}
        onConfirm={() => suspending && suspend.mutate(suspending.id)}
      />

      <ConfirmDialog
        open={reactivating !== null}
        onOpenChange={(open) => !open && setReactivating(null)}
        title={t(locale, "cust.reactivateTitle")}
        description={t(locale, "cust.reactivateDesc", {
          who: reactivating?.name ?? reactivating?.email ?? t(locale, "cust.thisCustomer"),
        })}
        confirmLabel={t(locale, "cust.reactivate")}
        isPending={reactivate.isPending}
        error={reactivate.error}
        onConfirm={() => reactivating && reactivate.mutate(reactivating.id)}
      />
    </div>
  );
}

/** Approve dialog: shows the customer's onboarding + persona and requires a manager. */
function ApproveDialog({
  customer,
  managers,
  locale,
  onOpenChange,
  onApproved,
}: {
  customer: AdminCustomer;
  managers: ManagerSummary[];
  locale: Locale;
  onOpenChange: (open: boolean) => void;
  onApproved: () => void;
}) {
  const [managerId, setManagerId] = useState(customer.managerId ?? "");

  // The admin may read any customer's onboarding via the manager detail endpoint.
  const detail = useQuery({
    queryKey: ["manager-customer", customer.id],
    queryFn: () => apiRequest<ManagerCustomerDetail>(`/manager/customers/${customer.id}`),
  });

  const approve = useMutation({
    mutationFn: () =>
      apiRequest(`/admin/customers/${customer.id}/approve`, {
        method: "POST",
        body: JSON.stringify({ managerId }),
      }),
    onSuccess: () => {
      toast.success(t(locale, "cust.toast.approved"));
      onApproved();
    },
  });

  const onboarding = detail.data?.onboarding;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(locale, "cust.approveTitle", { name: customer.name ?? customer.email })}</DialogTitle>
          <DialogDescription>{t(locale, "cust.approveDesc")}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 rounded-md border border-border bg-muted/40 p-4 text-sm">
          {detail.isLoading && <p className="text-muted-foreground">{t(locale, "cust.loadingOnboarding")}</p>}
          {detail.isError && (
            <p className="text-muted-foreground">{t(locale, "cust.onboardingError")}</p>
          )}
          {onboarding && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              <Field label={t(locale, "cust.col.persona")}>
                {onboarding.persona ? <StatusBadge status={onboarding.persona} /> : "—"}
              </Field>
              <Field label={t(locale, "cust.f.completed")}>{onboarding.completed ? t(locale, "cust.yes") : t(locale, "cust.notYet")}</Field>
              <Field label={t(locale, "cust.f.legalName")}>{onboarding.legalName ?? "—"}</Field>
              <Field label={t(locale, "cust.f.contact")}>{onboarding.contactName ?? "—"}</Field>
              <Field label={t(locale, "cust.f.phone")}>{onboarding.phone ?? "—"}</Field>
              <Field label={t(locale, "cust.f.location")}>
                {[onboarding.city, onboarding.state].filter(Boolean).join(", ") || "—"}
              </Field>
              <Field label={t(locale, "cust.f.notificationEmails")} full>
                {onboarding.notificationEmails.length ? onboarding.notificationEmails.join(", ") : "—"}
              </Field>
            </dl>
          )}
        </div>

        <div className="grid gap-2">
          <Label htmlFor="manager">{t(locale, "cust.manager")}</Label>
          <select
            id="manager"
            className="h-10 rounded-md border border-border bg-card px-3 text-sm"
            value={managerId}
            onChange={(event) => setManagerId(event.target.value)}
          >
            <option value="">{t(locale, "cust.selectManager")}</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {t(locale, m.customerCount === 1 ? "cust.mgrOptOne" : "cust.mgrOptMany", {
                  name: m.name ?? m.email,
                  n: m.customerCount,
                })}
              </option>
            ))}
          </select>
          {managers.length === 0 && (
            <p className="text-xs text-muted-foreground">{t(locale, "cust.noManagers")}</p>
          )}
        </div>

        {approve.error !== undefined && approve.error !== null && (
          <p role="alert" className="border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {messageForError(approve.error, t(locale, "cust.approveError"))}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={approve.isPending}>
            {t(locale, "common.cancel")}
          </Button>
          <Button onClick={() => approve.mutate()} disabled={approve.isPending || !managerId}>
            {approve.isPending ? t(locale, "cust.approving") : t(locale, "cust.approveAssign")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Reassign a customer's manager, recording a reason (logged server-side). */
function ReassignDialog({
  customer,
  managers,
  locale,
  onOpenChange,
  onDone,
}: {
  customer: AdminCustomer;
  managers: ManagerSummary[];
  locale: Locale;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  const [managerId, setManagerId] = useState(customer.managerId ?? "");
  const [reason, setReason] = useState("");

  const reassign = useMutation({
    mutationFn: () =>
      apiRequest(`/admin/customers/${customer.id}/manager`, {
        method: "POST",
        body: JSON.stringify({ managerId, reason }),
      }),
    onSuccess: () => {
      toast.success(t(locale, "cust.toast.reassigned"));
      onDone();
    },
  });

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(locale, "cust.reassignTitle")}</DialogTitle>
          <DialogDescription>{t(locale, "cust.reassignDesc", { name: customer.name ?? customer.email })}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="reassign-manager">{t(locale, "cust.manager")}</Label>
          <select
            id="reassign-manager"
            className="h-10 rounded-md border border-border bg-card px-3 text-sm"
            value={managerId}
            onChange={(event) => setManagerId(event.target.value)}
          >
            <option value="">{t(locale, "cust.selectManager")}</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {t(locale, m.customerCount === 1 ? "cust.mgrOptOne" : "cust.mgrOptMany", {
                  name: m.name ?? m.email,
                  n: m.customerCount,
                })}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="reassign-reason">{t(locale, "cust.reason")}</Label>
          <Textarea
            id="reassign-reason"
            placeholder={t(locale, "cust.reasonPlaceholder")}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
        {reassign.error !== undefined && reassign.error !== null && (
          <p role="alert" className="border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {messageForError(reassign.error, t(locale, "cust.reassignError"))}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={reassign.isPending}>
            {t(locale, "common.cancel")}
          </Button>
          <Button
            onClick={() => reassign.mutate()}
            disabled={reassign.isPending || !managerId || reason.trim().length < 3}
          >
            {reassign.isPending ? t(locale, "cust.saving") : t(locale, "cust.reassign")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? "col-span-2" : undefined}>
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}
