import type { Category } from "@prisma/client";
import { getLocale, getTranslations } from "next-intl/server";

import type { PickupRow } from "@/lib/logs";
import { STORED_CATEGORIES } from "@/lib/storage";
import { formatKg } from "@/lib/totals";

function difference(grams: number): string {
  const kg = formatKg(grams);
  return grams > 0 && kg !== "0.0" ? `+${kg}` : kg;
}

/** Collected against logged for one manifest. */
export async function ManifestTable({
  pickup,
  categories,
}: {
  pickup: PickupRow;
  categories: readonly Category[];
}) {
  const t = await getTranslations();
  const locale = await getLocale();

  return (
    <table className="w-full text-sm tabular-nums">
      <thead>
        <tr className="border-b border-border text-left">
          <th className="py-1 font-medium">{t("pickups.category")}</th>
          <th className="py-1 text-right font-medium">{t("pickups.collected")}</th>
          {pickup.reconciliation && (
            <>
              <th className="py-1 text-right font-medium">{t("pickups.logged")}</th>
              <th className="py-1 text-right font-medium">{t("pickups.difference")}</th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {categories.map((category) => {
          const code = category.code as (typeof STORED_CATEGORIES)[number];
          const collected = pickup.weights[code];
          const figures = pickup.reconciliation?.[code];
          if (collected === undefined && !figures?.logged) return null;
          return (
            <tr key={category.id}>
              <td className="py-1">{locale === "hi" ? category.labelHi : category.labelEn}</td>
              <td className="py-1 text-right">
                {collected === undefined ? t("pickups.notCollected") : `${formatKg(collected)} kg`}
              </td>
              {figures && (
                <>
                  <td className="py-1 text-right">{formatKg(figures.logged)} kg</td>
                  <td className="py-1 text-right">
                    {figures.collected === null ? "—" : `${difference(figures.collected - figures.logged)} kg`}
                  </td>
                </>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
