import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { ApiForm, type Field } from "@/components/api-form";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { WARD_KINDS } from "@/lib/validation";

export default async function WardsPage() {
  await requirePageUser(["ADMIN"]);
  const t = await getTranslations();
  const wards = await db.ward.findMany({ orderBy: { name: "asc" } });

  const fields = (name = "", kind = "WARD"): Field[] => [
    { name: "name", label: t("fields.name"), defaultValue: name, required: true },
    {
      name: "kind",
      label: t("fields.kind"),
      type: "select",
      defaultValue: kind,
      options: WARD_KINDS.map((value) => ({ value, label: t(`kinds.${value}`) })),
    },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("wards.title")}</h1>
      <Button asChild variant="outline" className="self-start">
        <Link href="/admin/wards/qr">{t("wards.qrSheet")}</Link>
      </Button>
      {wards.map((ward) => (
        <details key={ward.id} className="rounded-md border border-border p-3">
          <summary className="cursor-pointer">
            {ward.name} · {t(`kinds.${ward.kind}`)}
            {!ward.active && ` · ${t("common.inactive")}`}
          </summary>
          <div className="pt-3">
            <ApiForm
              url={`/api/admin/wards/${ward.id}`}
              method="PATCH"
              submitLabel={t("common.save")}
              fields={[
                ...fields(ward.name, ward.kind),
                { name: "active", label: t("fields.active"), type: "checkbox", defaultValue: ward.active },
              ]}
            />
          </div>
        </details>
      ))}
      <h2 className="text-lg font-medium">{t("wards.add")}</h2>
      <ApiForm url="/api/admin/wards" method="POST" submitLabel={t("common.add")} fields={fields()} resetOnSuccess />
    </>
  );
}
