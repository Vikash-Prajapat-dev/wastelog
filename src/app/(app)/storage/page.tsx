import { getLocale, getTranslations } from "next-intl/server";

import { ApiForm } from "@/components/api-form";
import { db } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { requirePageUser } from "@/lib/session";
import { STORED_CATEGORIES } from "@/lib/storage";
import { storageLog } from "@/lib/storage-log";
import { formatKg, istDate } from "@/lib/totals";

export default async function StoragePage() {
  await requirePageUser(["OFFICER", "ADMIN"]);
  const t = await getTranslations();
  const locale = await getLocale();
  const today = istDate(new Date());
  const [{ rows, limitHours }, categories] = await Promise.all([
    storageLog(),
    db.category.findMany({ where: { code: { in: [...STORED_CATEGORIES] } }, orderBy: { code: "asc" } }),
  ]);
  const label = (category: { labelEn: string; labelHi: string }) =>
    locale === "hi" ? category.labelHi : category.labelEn;

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("storage.title")}</h1>
      <p className="text-muted-foreground">{t("storage.intro", { hours: limitHours })}</p>
      <ApiForm
        url="/api/storage"
        method="POST"
        submitLabel={t("common.save")}
        resetOnSuccess
        fields={[
          { name: "date", label: t("fields.date"), type: "date", defaultValue: today, required: true },
          ...categories.map((category) => ({
            name: category.code,
            label: t("storage.weight", { category: label(category) }),
            type: "kg" as const,
          })),
        ]}
      />
      <h2 className="text-lg font-medium">{t("storage.history")}</h2>
      {rows.length === 0 && <p className="text-muted-foreground">{t("storage.empty")}</p>}
      <ul className="flex flex-col gap-1">
        {rows.map((row) => (
          <li key={row.id} className="border-b border-border py-1">
            <div className="flex justify-between gap-2">
              <span>
                {formatDay(row.day, locale)} · {label(row.category)}
              </span>
              <span className="tabular-nums">{formatKg(row.gramsStored)} kg</span>
            </div>
            {row.overdue && (
              <p className="text-sm font-medium text-red-700">
                ⚠ {t("storage.overdue", { kg: formatKg(row.overdueGrams), hours: limitHours })}
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
