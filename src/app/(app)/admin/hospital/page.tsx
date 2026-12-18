import { getTranslations } from "next-intl/server";

import { ApiForm, type Field } from "@/components/api-form";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/session";

export default async function HospitalPage() {
  await requirePageUser(["ADMIN"]);
  const t = await getTranslations();
  const hospital = await db.hospital.findFirstOrThrow();
  const settings = hospital.settings as { storageLimitHours?: number; retentionYears?: number };
  const validTo = hospital.authValidTo?.toISOString().slice(0, 10);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

  const field = (name: string, value: Field["defaultValue"], extra?: Partial<Field>): Field => ({
    name,
    label: t(`fields.${name}`),
    defaultValue: value,
    ...extra,
  });

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("hospital.title")}</h1>
      {validTo && validTo < today && (
        <p role="alert" className="text-red-700">
          {t("hospital.expired")}
        </p>
      )}
      <ApiForm
        url="/api/admin/hospital"
        method="PATCH"
        submitLabel={t("common.save")}
        fields={[
          field("name", hospital.name, { required: true }),
          field("address", hospital.address, { type: "textarea", required: true }),
          field("beds", hospital.beds, { type: "number", required: true }),
          field("authorisationNo", hospital.authorisationNo),
          field("authValidTo", validTo, { type: "date" }),
          field("cbwtfName", hospital.cbwtfName),
          field("cbwtfContact", hospital.cbwtfContact),
          field("storageLimitHours", settings.storageLimitHours ?? 48, { type: "number", required: true }),
          field("retentionYears", settings.retentionYears ?? 5, { type: "number", required: true }),
        ]}
      />
    </>
  );
}
