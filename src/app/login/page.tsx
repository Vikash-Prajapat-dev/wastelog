import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { DEMO_LOGINS, demoPassword, isDemo } from "@/lib/demo";
import { safeNext } from "@/lib/safe-next";
import { getCurrentUser } from "@/lib/session";
import { needsSetup } from "@/lib/setup";

import { demoLogIn } from "./actions";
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
      {isDemo() && (
        <section className="flex flex-col gap-2 border-t border-border pt-4">
          <h2 className="text-lg font-medium">{t("demo.tryAs")}</h2>
          {DEMO_LOGINS.map(({ role, phone }) => (
            <form key={role} action={demoLogIn}>
              <input type="hidden" name="phone" value={phone} />
              <Button variant="outline" size="lg" className="w-full">
                {t(`roles.${role}`)}
              </Button>
            </form>
          ))}
          <p className="text-sm text-muted-foreground">{t("demo.password", { password: demoPassword() })}</p>
        </section>
      )}
    </main>
  );
}
