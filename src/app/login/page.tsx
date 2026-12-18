import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { LanguageToggle } from "@/components/language-toggle";
import { safeNext } from "@/lib/safe-next";
import { getCurrentUser } from "@/lib/session";
import { needsSetup } from "@/lib/setup";

import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await needsSetup()) redirect("/setup");
  if (await getCurrentUser()) redirect(next);
  const t = await getTranslations();

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <LanguageToggle />
      <h1 className="text-3xl font-semibold text-primary">{t("app.name")}</h1>
      <p className="text-muted-foreground">{t("app.tagline")}</p>
      <h2 className="text-xl font-medium">{t("login.title")}</h2>
      <LoginForm next={next} />
    </main>
  );
}
