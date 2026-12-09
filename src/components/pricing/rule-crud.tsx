"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type Column } from "@/components/data-table";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/api";
import { messageForError } from "@/lib/errors";
import { t, type Locale } from "@/lib/messages";
import { useListQuery } from "@/lib/use-list-query";

/**
 * One editable pricing rule's field. All values move through the form as strings (so a blank
 * numeric input is just `""`, never `NaN`); `toBody` on the parent does the Number()/null
 * conversion the API expects.
 */
export interface RuleField {
  name: string;
  label: string;
  kind: "text" | "number";
  step?: string;
  min?: number;
  /** false = optional text; a number field with `nullable` may be left blank (→ null). */
  required?: boolean;
  nullable?: boolean;
  placeholder?: string;
  help?: string;
}

export interface RuleCrudProps<T extends { id: string; isActive?: boolean }> {
  title: string;
  description: string;
  noun: string;
  /** Localized plural of `noun`, used for the empty-state message. */
  nounPlural: string;
  /** Active UI locale, for all chrome this component renders itself. */
  locale: Locale;
  /** API base path, e.g. "/admin/industries". */
  endpoint: string;
  queryKey: string;
  columns: Column<T>[];
  fields: RuleField[];
  toForm: (row: T) => Record<string, string>;
  toBody: (values: Record<string, string>) => Record<string, unknown>;
  /** Called after any create/update/status change so the live preview can recompute. */
  onChanged?: () => void;
}

type FormValues = Record<string, string>;

function buildSchema(fields: RuleField[], locale: Locale) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    const required = t(locale, "rule.err.required", { label: field.label });
    const mustBeNumber = t(locale, "rule.err.number", { label: field.label });
    const tooSmall = t(locale, "rule.err.small", { label: field.label });
    if (field.kind === "number") {
      const numeric = (v: string) => v.trim() !== "" && Number.isFinite(Number(v));
      if (field.nullable) {
        shape[field.name] = z
          .string()
          .trim()
          .refine((v) => v === "" || numeric(v), mustBeNumber)
          .refine((v) => v === "" || Number(v) >= (field.min ?? -Infinity), tooSmall);
      } else {
        shape[field.name] = z
          .string()
          .trim()
          .min(1, required)
          .refine(numeric, mustBeNumber)
          .refine((v) => Number(v) >= (field.min ?? -Infinity), tooSmall);
      }
    } else {
      const base = z.string().trim();
      shape[field.name] = field.required === false ? base : base.min(1, required);
    }
  }
  return z.object(shape);
}

export function RuleCrud<T extends { id: string; isActive?: boolean }>(props: RuleCrudProps<T>) {
  const { title, description, noun, nounPlural, locale, endpoint, queryKey, columns, fields, toForm, toBody, onChanged } = props;
  const client = useQueryClient();
  const [editing, setEditing] = useState<T | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [statusTarget, setStatusTarget] = useState<T | null>(null);

  const schema = useMemo(() => buildSchema(fields, locale), [fields, locale]);
  const emptyForm = useMemo<FormValues>(
    () => Object.fromEntries(fields.map((f) => [f.name, ""])),
    [fields],
  );

  const list = useListQuery<T>({ key: queryKey, path: endpoint, mode: "client" });
  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: emptyForm,
  });

  function refresh() {
    void client.invalidateQueries({ queryKey: [queryKey] });
    onChanged?.();
  }

  const save = useMutation({
    mutationFn: (values: FormValues) => {
      const body = JSON.stringify(toBody(values));
      return editing
        ? apiRequest<T>(`${endpoint}/${editing.id}`, { method: "PATCH", body })
        : apiRequest<T>(endpoint, { method: "POST", body });
    },
    onSuccess: () => {
      toast.success(t(locale, editing ? "rule.updated" : "rule.created", { title }));
      close();
      refresh();
    },
  });

  const setStatus = useMutation({
    mutationFn: ({ row, isActive }: { row: T; isActive: boolean }) =>
      apiRequest(`${endpoint}/${row.id}`, { method: "PATCH", body: JSON.stringify({ isActive }) }),
    onSuccess: (_r, variables) => {
      toast.success(t(locale, variables.isActive ? "rule.restored" : "rule.deactivated"));
      setStatusTarget(null);
      refresh();
    },
    onError: (error: unknown) => toast.error(messageForError(error, t(locale, "rule.updateError"))),
  });

  function openCreate() {
    setEditing(null);
    save.reset();
    form.reset(emptyForm);
    setShowForm(true);
  }
  function openEdit(row: T) {
    setEditing(row);
    save.reset();
    form.reset({ ...emptyForm, ...toForm(row) });
    setShowForm(true);
  }
  function close() {
    setShowForm(false);
    setEditing(null);
    save.reset();
  }

  return (
    <div>
      <div className="mb-4 flex items-start justify-between gap-4">
        <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
        <Button onClick={openCreate} className="shrink-0">
          {t(locale, "rule.add", { noun })}
        </Button>
      </div>

      <DataTable
        columns={columns}
        state={list}
        rowKey={(row) => row.id}
        noun={noun}
        nounPlural={nounPlural}
        emptyMessage={t(locale, "rule.empty", { nounPlural })}
        actions={(row) => (
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => openEdit(row)}>
              {t(locale, "common.edit")}
            </Button>
            {row.isActive !== undefined && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setStatus.reset();
                  setStatusTarget(row);
                }}
              >
                {t(locale, row.isActive ? "common.deactivate" : "pkg.restore")}
              </Button>
            )}
          </div>
        )}
      />

      <FormDialog
        open={showForm}
        onOpenChange={(open) => !open && close()}
        title={editing ? t(locale, "rule.edit", { noun }) : t(locale, "rule.add", { noun })}
        description={description}
        form={form}
        onSubmit={(values) => save.mutate(values)}
        submitLabel={editing ? t(locale, "rule.saveChanges") : t(locale, "rule.create", { noun })}
        isPending={save.isPending}
        error={save.error ?? undefined}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.name} className="grid gap-1.5">
              <label className="text-sm font-medium" htmlFor={`rule-${field.name}`}>
                {field.label}
              </label>
              <Input
                id={`rule-${field.name}`}
                type={field.kind === "number" ? "number" : "text"}
                step={field.step}
                min={field.min}
                placeholder={field.placeholder}
                {...form.register(field.name)}
              />
              {field.help && <span className="text-xs text-muted-foreground">{field.help}</span>}
              {form.formState.errors[field.name] && (
                <span className="text-xs text-destructive">
                  {String(form.formState.errors[field.name]?.message ?? "")}
                </span>
              )}
            </div>
          ))}
        </div>
      </FormDialog>

      {statusTarget && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setStatusTarget(null)}
          title={t(locale, statusTarget.isActive ? "rule.deactivateTitle" : "rule.restoreTitle", { noun })}
          description={t(locale, statusTarget.isActive ? "rule.deactivateDesc" : "rule.restoreDesc")}
          confirmLabel={t(locale, statusTarget.isActive ? "common.deactivate" : "pkg.restore")}
          variant={statusTarget.isActive ? "destructive" : "default"}
          isPending={setStatus.isPending}
          error={setStatus.error ?? undefined}
          onConfirm={() => setStatus.mutate({ row: statusTarget, isActive: !statusTarget.isActive })}
        />
      )}
    </div>
  );
}
