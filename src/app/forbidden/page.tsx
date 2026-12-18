import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function ForbiddenPage() {
  const t = await getTranslations();

  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 p-6">
      <h1 className="text-2xl font-semibold">{t("forbidden.title")}</h1>
      <p>{t("forbidden.text")}</p>
      <Link href="/home" className="text-primary underline">
        {t("nav.home")}
      </Link>
    </main>
  );
}
