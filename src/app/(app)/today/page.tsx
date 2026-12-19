import { getLocale, getTranslations } from "next-intl/server";

import { ApiForm } from "@/components/api-form";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { findEntries, toRollup } from "@/lib/entries";
import { formatDay, formatTime } from "@/lib/format";
import { requirePageUser } from "@/lib/session";
import {
  CATEGORY_CODES,
  SHIFTS,
  effectiveEntries,
  exactKg,
  formatKg,
  istDate,
  istDayRange,
  shiftRange,
  totalGrams,
  totalsByCategory,
} from "@/lib/totals";
import { cn } from "@/lib/utils";

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await requirePageUser(["WARD", "OFFICER", "ADMIN"]);
  const t = await getTranslations();
  const locale = await getLocale();
  const today = istDate(new Date());
  const asked = (await searchParams).date ?? "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)) ? asked : today;

  // A ward user with no ward must see nothing, not everything.
  const wardId = user.role === "WARD" ? (user.wardId ?? "none") : undefined;
  const day = istDayRange(date);
  // The night shift ends at 06:00 the next morning, so read a little further.
  const night = shiftRange(date, "NIGHT");

  const [rows, categories, wards, signOffs] = await Promise.all([
    findEntries({ from: day.from, to: night.to }, wardId),
    db.category.findMany({ orderBy: { code: "asc" } }),
    db.ward.findMany({ where: wardId ? { id: wardId } : {}, orderBy: { name: "asc" } }),
    db.shiftSignOff.findMany({
      where: { date: new Date(`${date}T00:00:00Z`), ...(wardId ? { wardId } : {}) },
      include: { signedBy: { select: { name: true } } },
    }),
  ]);

  const dayRows = rows.filter((row) => row.at < day.to);
  const totals = totalsByCategory(dayRows.map(toRollup));
  const label = (category: { labelEn: string; labelHi: string }) =>
    locale === "hi" ? category.labelHi : category.labelEn;
  const activeWards = wards.filter(
    (ward) => ward.active || rows.some((row) => row.wardId === ward.id),
  );

  return (
    <>
      <h1 className="text-2xl font-semibold">
        {date === today ? t("today.title") : formatDay(date, locale)}
      </h1>
      <form className="flex items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">{t("fields.date")}</span>
          <input type="date" name="date" defaultValue={date} max={today} className="rounded-md border border-input px-3 py-2" />
        </label>
        <Button variant="outline">{t("today.show")}</Button>
      </form>

      <table className="w-full border-collapse">
        <tbody>
          {CATEGORY_CODES.map((code) => {
            const category = categories.find((item) => item.code === code);
            return (
              category && (
                <tr key={code} className="border-b border-border">
                  <th scope="row" className="py-1 text-left font-normal">
                    <span
                      aria-hidden
                      className="mr-2 inline-block size-4 rounded-full border border-border align-middle"
                      style={{ backgroundColor: category.colour }}
                    />
                    {label(category)}
                  </th>
                  <td className="text-right tabular-nums">{t("today.bags", { count: totals[code].bags })}</td>
                  <td className="text-right tabular-nums">{formatKg(totals[code].grams)} kg</td>
                </tr>
              )
            );
          })}
          <tr className="font-semibold">
            <th scope="row" className="py-1 text-left">{t("today.total")}</th>
            <td />
            <td className="text-right tabular-nums">{formatKg(totalGrams(dayRows.map(toRollup)))} kg</td>
          </tr>
        </tbody>
      </table>

      <h2 className="text-lg font-medium">{t("today.signOff")}</h2>
      <p className="text-sm text-muted-foreground">{t("today.nightNote")}</p>
      {activeWards.map((ward) => (
        <section key={ward.id} className="rounded-md border border-border p-3">
          <h3 className="font-medium">{ward.name}</h3>
          {SHIFTS.map((shift) => {
            const range = shiftRange(date, shift);
            const inShift = rows
              .filter((row) => row.wardId === ward.id && row.at >= range.from && row.at < range.to)
              .map(toRollup);
            const count = effectiveEntries(inShift).length;
            const grams = totalGrams(inShift);
            const signed = signOffs.find((item) => item.wardId === ward.id && item.shift === shift);
            const changed = signed && (signed.entryCount !== count || signed.totalGrams !== grams);
            return (
              <div key={shift} className="flex flex-wrap items-center justify-between gap-2 py-1">
                <span>
                  {t(`shifts.${shift}`)} · {t("today.entries", { count })} · {formatKg(grams)} kg
                </span>
                {signed ? (
                  <span className={cn("text-sm", changed ? "text-red-700" : "text-primary")}>
                    ✓ {t("today.signedBy", { name: signed.signedBy.name, time: formatTime(signed.signedAt, locale) })}
                    {changed && ` · ${t("today.changedSince", { kg: formatKg(signed.totalGrams) })}`}
                  </span>
                ) : range.from <= new Date() ? (
                  <ApiForm
                    url="/api/sign-offs"
                    method="POST"
                    fields={[]}
                    body={{ wardId: ward.id, date, shift }}
                    submitLabel={t("today.sign")}
                  />
                ) : (
                  <span className="text-sm text-muted-foreground">{t("today.notStarted")}</span>
                )}
              </div>
            );
          })}
        </section>
      ))}

      <h2 className="text-lg font-medium">{t("today.list")}</h2>
      {dayRows.length === 0 && <p className="text-muted-foreground">{t("today.empty")}</p>}
      <ul className="flex flex-col gap-2">
        {dayRows.map((row) => (
          <li key={row.id} className="rounded-md border border-border p-3">
            <div className={cn("flex flex-wrap justify-between gap-2", row.correctedBy && "line-through opacity-60")}>
              <span>
                {formatTime(row.at, locale)} · {row.ward.name} · {label(row.category)}
              </span>
              <span className="tabular-nums">
                {exactKg(row.grams)} kg · {t("today.bags", { count: row.bags })}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              {row.enteredBy.name}
              {row.correctionReason && ` · ${t("today.correction", { reason: row.correctionReason })}`}
              {row.correctedBy && ` · ${t("today.replaced")}`}
            </p>
            {user.role === "OFFICER" && !row.correctedBy && (
              <details>
                <summary className="cursor-pointer text-sm text-primary">{t("today.correct")}</summary>
                <div className="pt-2">
                  <ApiForm
                    url={`/api/waste-entries/${row.id}/correct`}
                    method="POST"
                    submitLabel={t("common.save")}
                    fields={[
                      {
                        name: "categoryId",
                        label: t("fields.categoryId"),
                        type: "select",
                        defaultValue: row.categoryId,
                        options: categories
                          .filter((item) => item.active || item.id === row.categoryId)
                          .map((item) => ({ value: item.id, label: label(item) })),
                      },
                      { name: "grams", label: t("fields.grams"), type: "kg", defaultValue: row.grams, required: true },
                      { name: "bags", label: t("fields.bags"), type: "number", defaultValue: row.bags, required: true },
                      { name: "reason", label: t("fields.reason"), required: true },
                    ]}
                  />
                </div>
              </details>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
