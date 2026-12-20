import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { ManifestTable } from "@/components/manifest-table";
import { PrintButton } from "@/components/print-button";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { findPickups } from "@/lib/logs";
import { requirePageUser } from "@/lib/session";
import { STORED_CATEGORIES } from "@/lib/storage";

/** One manifest laid out for printing on A4, with lines to sign by hand. */
export default async function ManifestPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser(["OFFICER"]);
  const { id } = await params;
  const t = await getTranslations();
  const locale = await getLocale();
  const [pickups, hospital, categories] = await Promise.all([
    findPickups(),
    db.hospital.findFirst(),
    db.category.findMany({ where: { code: { in: [...STORED_CATEGORIES] } }, orderBy: { code: "asc" } }),
  ]);
  const pickup = pickups.find((row) => row.id === id && row.status === "current");
  if (!pickup) notFound();

  const details = [
    [t("fields.at"), formatDateTime(pickup.dateTime, locale)],
    [t("pickups.authorisation"), hospital?.authorisationNo ?? "—"],
    [t("pickups.facility"), hospital?.cbwtfName ?? "—"],
    [t("fields.vehicleNo"), pickup.vehicleNo],
    [t("fields.driverName"), pickup.driverName],
  ];
  const signatures = [
    [t("pickups.officerSignature"), pickup.signedBy.name],
    [t("fields.collectorName"), pickup.collectorName],
  ];

  return (
    <>
      <PrintButton label={t("common.print")} />
      <h1 className="text-2xl font-semibold">{t("pickups.manifest")}</h1>
      {hospital && (
        <p>
          <strong>{hospital.name}</strong>
          <br />
          {hospital.address}
        </p>
      )}
      <dl className="grid grid-cols-2 gap-1 text-sm">
        {details.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-medium">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <ManifestTable pickup={pickup} categories={categories} />
      {pickup.notes && <p className="text-sm">{pickup.notes}</p>}
      <div className="mt-8 grid grid-cols-2 gap-8">
        {signatures.map(([label, name]) => (
          <div key={label} className="border-t border-foreground pt-1 text-sm">
            {label}: {name}
          </div>
        ))}
      </div>
    </>
  );
}
