import { getTranslations } from "next-intl/server";

import { ApiForm, type Field } from "@/components/api-form";
import type { RecordStatus } from "@/lib/records";

/** One manifest, incident or training: struck through once it no longer stands. */
export async function RecordCard({
  record,
  children,
  correction,
}: {
  record: { id: string; status: RecordStatus; correctsId: string | null; correctionReason: string | null };
  children: React.ReactNode;
  /** The form that replaces this record; left out for people who cannot correct. */
  correction?: { url: string; fields: Field[] };
}) {
  const t = await getTranslations();
  const standing = record.status === "current";

  return (
    <li className="flex flex-col gap-1 border-b border-border py-3">
      <div className={record.status === "replaced" ? "text-muted-foreground line-through" : undefined}>
        {children}
      </div>
      {record.status !== "current" && (
        <p className="text-sm font-medium text-muted-foreground">{t(`records.${record.status}`)}</p>
      )}
      {record.correctsId && (
        <p className="text-sm text-muted-foreground">
          {t("records.because", { reason: record.correctionReason ?? "" })}
        </p>
      )}
      {correction && record.status !== "replaced" && (
        <details className="print:hidden">
          <summary className="cursor-pointer text-sm text-primary">
            {standing ? t("records.correct") : t("records.restore")}
          </summary>
          <div className="pt-2">
            <ApiForm
              url={correction.url}
              method="POST"
              submitLabel={t("common.save")}
              body={{ correctsId: record.id }}
              fields={[
                ...correction.fields,
                { name: "reason", label: t("fields.reason"), required: true },
                { name: "cancelled", label: t("fields.cancelled"), type: "checkbox" },
              ]}
            />
          </div>
        </details>
      )}
    </li>
  );
}
