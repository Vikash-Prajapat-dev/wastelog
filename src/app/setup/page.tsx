import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ApiForm, type Field } from "@/components/api-form";
import { LanguageToggle } from "@/components/language-toggle";
import { needsSetup } from "@/lib/setup";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (!(await needsSetup())) redirect("/");
  const t = await getTranslations();

  const fields: Field[] = [
    { name: "hospitalName", label: t("fields.hospitalName"), required: true },
    { name: "address", label: t("fields.address"), type: "textarea", required: true },
    { name: "beds", label: t("fields.beds"), type: "number", required: true },
    { name: "adminName", label: t("fields.adminName"), required: true },
    { name: "phone", label: t("fields.phone"), type: "tel", required: true },
    { name: "password", label: t("fields.password"), type: "password", required: true },
  ];

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <LanguageToggle />
      <h1 className="text-2xl font-semibold text-primary">{t("setup.title")}</h1>
      <p className="text-muted-foreground">{t("setup.intro")}</p>
      <ApiForm url="/api/setup" method="POST" fields={fields} submitLabel={t("setup.submit")} successHref="/login" />
    </main>
  );
}
