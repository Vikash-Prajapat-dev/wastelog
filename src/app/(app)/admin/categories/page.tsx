import { getTranslations } from "next-intl/server";

import { ApiForm } from "@/components/api-form";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/session";

export default async function CategoriesPage() {
  await requirePageUser(["ADMIN"]);
  const t = await getTranslations();
  const categories = await db.category.findMany({ orderBy: { code: "asc" } });

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("categories.title")}</h1>
      {categories.map((category) => (
        <details key={category.id} className="rounded-md border border-border p-3">
          <summary className="cursor-pointer">
            <span
              aria-hidden
              className="mr-2 inline-block size-4 rounded-full border border-border align-middle"
              style={{ backgroundColor: category.colour }}
            />
            {category.labelEn} · {category.labelHi}
            {!category.active && ` · ${t("common.inactive")}`}
          </summary>
          <div className="pt-3">
            <ApiForm
              url={`/api/admin/categories/${category.id}`}
              method="PATCH"
              submitLabel={t("common.save")}
              fields={[
                { name: "labelEn", label: t("fields.labelEn"), defaultValue: category.labelEn, required: true },
                { name: "labelHi", label: t("fields.labelHi"), defaultValue: category.labelHi, required: true },
                { name: "colour", label: t("fields.colour"), type: "color", defaultValue: category.colour },
                { name: "active", label: t("fields.active"), type: "checkbox", defaultValue: category.active },
              ]}
            />
          </div>
        </details>
      ))}
    </>
  );
}
