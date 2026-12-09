"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Eye } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { StatusBadge } from "@/components/status-badge";
import { UploadPanel } from "@/components/upload-panel";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest, ApiError } from "@/lib/api";
import { allowedTransitions, useStatusContract } from "@/lib/documents";
import { messageForError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { t, tOptional, type Locale, type MessageKey } from "@/lib/messages";
import { useLocale } from "@/lib/use-locale";
import type {
  DocumentHistoryEntry,
  DocumentRecord,
  DocumentStatus,
  DocumentVersion,
  UserRole,
} from "@/lib/types";

const TRANSITION_LABEL: Record<DocumentStatus, MessageKey> = {
  pending: "dd.tl.pending",
  under_review: "dd.tl.under_review",
  approved: "dd.tl.approved",
  submitted_to_government: "dd.tl.submitted_to_government",
  rejected: "dd.tl.rejected",
  expiring_soon: "dd.tl.expiring_soon",
  expired: "dd.tl.expired",
};

const KIND_LABEL: Record<string, MessageKey> = {
  customer: "sd.kind.customer",
  staff_on_behalf: "sd.kind.staff_on_behalf",
  official: "sd.kind.official",
};

/** Localized, lowercased status word for interpolation into a sentence. */
function statusWord(status: string, locale: Locale): string {
  return (tOptional(locale, `status.${status}` as MessageKey) ?? status.replaceAll("_", " ")).toLowerCase();
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface DocumentDrawerProps {
  document: DocumentRecord;
  customerLabel: string;
  serviceLabel: string;
  role: UserRole;
  token: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DocumentDrawer({
  document,
  customerLabel,
  serviceLabel,
  role,
  token,
  open,
  onOpenChange,
}: DocumentDrawerProps) {
  const locale = useLocale();
  const client = useQueryClient();
  const contract = useStatusContract();
  const [rejecting, setRejecting] = useState(false);

  const versions = useQuery({
    queryKey: ["document-versions", document.id],
    queryFn: () => apiRequest<DocumentVersion[]>(`/documents/${document.id}/versions`),
    enabled: open,
  });
  const history = useQuery({
    queryKey: ["document-history", document.id],
    queryFn: () => apiRequest<DocumentHistoryEntry[]>(`/documents/${document.id}/history`),
    enabled: open,
  });

  const refresh = () => {
    void client.invalidateQueries({ queryKey: ["admin-documents"] });
    void client.invalidateQueries({ queryKey: ["document-versions", document.id] });
    void client.invalidateQueries({ queryKey: ["document-history", document.id] });
  };

  const transition = useMutation({
    mutationFn: ({ toStatus, note }: { toStatus: DocumentStatus; note?: string }) =>
      apiRequest(`/documents/${document.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ fromStatus: document.status, toStatus, note }),
      }),
    onSuccess: (_result, variables) => {
      toast.success(t(locale, "dd.movedTo", { status: statusWord(variables.toStatus, locale) }));
      setRejecting(false);
      refresh();
    },
    onError: (error: unknown) => toast.error(messageForError(error, t(locale, "dd.statusError"))),
  });

  const nextStatuses = allowedTransitions(contract.data, role, document.status);

  async function openSignedUrl(versionId: string, mode: "download-url" | "preview-url") {
    try {
      const result = await apiRequest<{ downloadUrl: string }>(
        `/documents/${document.id}/versions/${versionId}/${mode}`,
      );
      window.open(result.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(messageForError(error, t(locale, "sd.openFileError")));
    }
  }

  const sortedVersions = [...(versions.data ?? [])].sort((a, b) => a.versionNo - b.versionNo);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-3">
            <span className="truncate">{document.fileName}</span>
            <StatusBadge status={document.status} />
          </SheetTitle>
          <SheetDescription>
            {customerLabel} · {serviceLabel}
          </SheetDescription>
        </SheetHeader>

        <div className="grid gap-6 px-4 pb-8">
          {/* Actions, driven by the statuses contract for this role. */}
          <section className="grid gap-2">
            <h3 className="text-sm font-semibold">{t(locale, "dd.actions")}</h3>
            {contract.isLoading && (
              <p className="text-sm text-muted-foreground">{t(locale, "dd.loadingActions")}</p>
            )}
            {!contract.isLoading && nextStatuses.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {t(locale, "dd.noStatusChange", { status: statusWord(document.status, locale) })}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {nextStatuses.map((status) =>
                status === "rejected" ? (
                  <Button
                    key={status}
                    variant="destructive"
                    disabled={transition.isPending}
                    onClick={() => setRejecting(true)}
                  >
                    {t(locale, TRANSITION_LABEL[status])}
                  </Button>
                ) : (
                  <Button
                    key={status}
                    variant={status === "approved" ? "default" : "outline"}
                    disabled={transition.isPending}
                    onClick={() => transition.mutate({ toStatus: status })}
                  >
                    {t(locale, TRANSITION_LABEL[status])}
                  </Button>
                ),
              )}
            </div>

            {rejecting && (
              <RejectForm
                locale={locale}
                pending={transition.isPending}
                error={transition.error}
                onCancel={() => setRejecting(false)}
                onSubmit={(note) => transition.mutate({ toStatus: "rejected", note })}
              />
            )}
          </section>

          {/* Uploads. */}
          <section className="grid gap-3">
            <h3 className="text-sm font-semibold">{t(locale, "dd.upload")}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <UploadPanel
                title={t(locale, "sd.onBehalf")}
                description={t(locale, "sd.onBehalfDesc")}
                path={`/documents/${document.id}/upload`}
                token={token}
                onDone={refresh}
              />
              <UploadPanel
                title={t(locale, "sd.officialFile")}
                description={t(locale, "sd.officialFileDesc")}
                path={`/documents/${document.id}/approved-upload`}
                token={token}
                onDone={refresh}
              />
            </div>
          </section>

          {/* Versions. */}
          <section className="grid gap-2">
            <h3 className="text-sm font-semibold">{t(locale, "dd.versions", { n: sortedVersions.length })}</h3>
            {versions.isLoading && <p className="text-sm text-muted-foreground">{t(locale, "dd.loadingVersions")}</p>}
            {versions.isError && (
              <p role="alert" className="text-sm text-destructive">
                {messageForError(versions.error, t(locale, "dd.versionsError"))}
              </p>
            )}
            {versions.isSuccess && sortedVersions.length === 0 && (
              <p className="text-sm text-muted-foreground">{t(locale, "sd.noVersions")}</p>
            )}
            <ul className="grid gap-2">
              {sortedVersions.map((version) => (
                <li
                  key={version.id}
                  className="flex items-center justify-between gap-3 border border-border bg-card p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      v{version.versionNo} · {version.fileName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {KIND_LABEL[version.kind] ? t(locale, KIND_LABEL[version.kind]) : version.kind} · {formatBytes(version.sizeBytes)} ·{" "}
                      {formatDate(version.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      aria-label={t(locale, "dd.previewV", { n: version.versionNo })}
                      onClick={() => openSignedUrl(version.id, "preview-url")}
                    >
                      <Eye size={15} />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      aria-label={t(locale, "dd.downloadV", { n: version.versionNo })}
                      onClick={() => openSignedUrl(version.id, "download-url")}
                    >
                      <Download size={15} />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Timeline. */}
          <section className="grid gap-2">
            <h3 className="text-sm font-semibold">{t(locale, "dd.timeline")}</h3>
            {history.isLoading && <p className="text-sm text-muted-foreground">{t(locale, "dd.loadingTimeline")}</p>}
            {history.isError && (
              <p role="alert" className="text-sm text-destructive">
                {messageForError(history.error, t(locale, "dd.timelineError"))}
              </p>
            )}
            <ol className="grid gap-3 border-l border-border pl-4">
              {(history.data ?? []).map((entry) => (
                <li key={entry.id} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-primary" />
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    {entry.fromStatus && <StatusBadge status={entry.fromStatus} />}
                    <span aria-hidden>→</span>
                    <StatusBadge status={entry.toStatus} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(entry.createdAt)}
                    {entry.changedBy ? ` · ${entry.changedBy.name ?? entry.changedBy.email}` : ""}
                  </p>
                  {entry.note && <p className="mt-1 text-sm">{entry.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

type RejectValues = { note: string };

function RejectForm({
  locale,
  pending,
  error,
  onCancel,
  onSubmit,
}: {
  locale: Locale;
  pending: boolean;
  error: unknown;
  onCancel: () => void;
  onSubmit: (note: string) => void;
}) {
  const rejectSchema = z.object({
    note: z.string().trim().min(5, t(locale, "dd.noteRequired")).max(1000),
  });
  const form = useForm<RejectValues>({ resolver: zodResolver(rejectSchema), defaultValues: { note: "" } });
  const serverError =
    error instanceof ApiError && error.code === "NOTE_REQUIRED" ? error.message : null;

  return (
    <form
      className="mt-2 grid gap-2 border border-border bg-muted/40 p-3"
      onSubmit={form.handleSubmit((values) => onSubmit(values.note))}
      noValidate
    >
      <label className="text-sm font-medium" htmlFor="reject-note">
        {t(locale, "dd.reason")}
      </label>
      <Textarea id="reject-note" rows={3} {...form.register("note")} />
      {(form.formState.errors.note?.message || serverError) && (
        <span className="text-xs text-destructive">
          {form.formState.errors.note?.message ?? serverError}
        </span>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
          {t(locale, "common.cancel")}
        </Button>
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? t(locale, "dd.rejecting") : t(locale, "sd.confirmRejection")}
        </Button>
      </div>
    </form>
  );
}

