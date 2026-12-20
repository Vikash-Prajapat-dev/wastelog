import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import { ApiForm, type Field } from "@/components/api-form";
import { ManifestTable } from "@/components/manifest-table";
import { RecordCard } from "@/components/record-card";
import { db } from "@/lib/db";
import { dateTimeValue, formatDateTime } from "@/lib/format";
import { findPickups, type PickupRow } from "@/lib/logs";
import { vehicleLog } from "@/lib/pickups";
import { current } from "@/lib/records";
import { requirePageUser } from "@/lib/session";
import { STORED_CATEGORIES } from "@/lib/storage";
import { formatKg } from "@/lib/totals";

// Each one carries its own correction form, so only the latest are drawn.
const SHOWN = 12;

export default async function PickupsPage() {
  await requirePageUser(["OFFICER"]);
  const t = await getTranslations();
  const locale = await getLocale();
  const [pickups, categories] = await Promise.all([
    findPickups(),
    db.category.findMany({ where: { code: { in: [...STORED_CATEGORIES] } }, orderBy: { code: "asc" } }),
  ]);
  const vehicles = vehicleLog(
    current(pickups).map((pickup) => ({
      ...pickup,
      at: pickup.dateTime,
      lines: pickup.lines.map((line) => ({ grams: line.gramsCollected })),
    })),
  );

  const fields = (pickup?: PickupRow): Field[] => [
    {
      name: "at",
      label: t("fields.at"),
      type: "datetime-local",
      defaultValue: dateTimeValue(pickup?.dateTime ?? new Date()),
      required: true,
    },
    { name: "vehicleNo", label: t("fields.vehicleNo"), defaultValue: pickup?.vehicleNo, required: true },
    { name: "driverName", label: t("fields.driverName"), defaultValue: pickup?.driverName, required: true },
    {
      name: "collectorName",
      label: t("fields.collectorName"),
      defaultValue: pickup?.collectorName,
      required: true,
    },
    ...categories.map((category) => ({
      name: category.code,
      label: t("pickups.weight", { category: locale === "hi" ? category.labelHi : category.labelEn }),
      type: "kg" as const,
      defaultValue: pickup?.weights[category.code as (typeof STORED_CATEGORIES)[number]],
    })),
    { name: "notes", label: t("fields.notes"), type: "textarea", defaultValue: pickup?.notes },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("pickups.title")}</h1>
      <p className="text-muted-foreground">{t("pickups.intro")}</p>
      <ApiForm url="/api/pickups" method="POST" submitLabel={t("pickups.sign")} resetOnSuccess fields={fields()} />

      <h2 className="text-lg font-medium">{t("pickups.history")}</h2>
      {pickups.length === 0 && <p className="text-muted-foreground">{t("records.empty")}</p>}
      <ul className="flex flex-col">
        {pickups.slice(0, SHOWN).map((pickup) => (
          <RecordCard key={pickup.id} record={pickup} correction={{ url: "/api/pickups", fields: fields(pickup) }}>
            <p className="font-medium">
              {formatDateTime(pickup.dateTime, locale)} · {pickup.vehicleNo}
            </p>
            <p className="text-sm">
              {t("pickups.people", {
                driver: pickup.driverName,
                collector: pickup.collectorName,
                officer: pickup.signedBy.name,
              })}
            </p>
            {pickup.notes && <p className="text-sm">{pickup.notes}</p>}
            <ManifestTable pickup={pickup} categories={categories} />
            {pickup.status === "current" && (
              <Link href={`/pickups/${pickup.id}`} className="text-sm text-primary underline">
                {t("pickups.manifest")}
              </Link>
            )}
          </RecordCard>
        ))}
      </ul>

      <h2 className="text-lg font-medium">{t("pickups.vehicles")}</h2>
      {vehicles.length === 0 && <p className="text-muted-foreground">{t("records.empty")}</p>}
      <ul className="flex flex-col">
        {vehicles.map((vehicle) => (
          <li key={vehicle.vehicleNo} className="border-b border-border py-2">
            <p className="font-medium">{vehicle.vehicleNo}</p>
            <p className="text-sm">
              {t("pickups.visits", {
                count: vehicle.trips,
                kg: formatKg(vehicle.grams),
                last: formatDateTime(vehicle.lastAt, locale),
              })}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("pickups.operators", {
                drivers: vehicle.drivers.join(", "),
                collectors: vehicle.collectors.join(", "),
              })}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
