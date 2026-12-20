// The public landing page. Staff who are signed in go straight to the app.
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { LanguageToggle } from "@/components/language-toggle";
import { AppPreview } from "@/components/landing/app-preview";
import { Button } from "@/components/ui/button";
import { isDemo } from "@/lib/demo";
import { getCurrentUser } from "@/lib/session";
import { needsSetup } from "@/lib/setup";

export const dynamic = "force-dynamic";

const FORM_IV_URL = "https://ppcb.punjab.gov.in/media/documents/Form_IV_BMW.pdf";
const STEPS = ["weigh", "pickup", "print"] as const;
const FEATURES = ["qr", "colours", "manifests", "logs", "perBed", "formIv", "languages"] as const;
const AUDIENCE = ["hospitals", "nursing", "clinics", "labs", "nurses"] as const;
const FAQ = ["free", "official", "files", "phone"] as const;

export default async function LandingPage() {
  if (await needsSetup()) redirect("/setup");
  if (await getCurrentUser()) redirect("/home");
  const t = await getTranslations("landing");
  const demo = isDemo();
  // Set when the code is published; until then there is nothing to link to.
  const repo = process.env.REPO_URL?.replace(/\/$/, "");
  const demoUrl = demo ? "/login" : process.env.DEMO_URL;
  const commands = [
    `git clone ${repo ?? "<repository address>"} wastelog`,
    "cd wastelog && cp .env.example .env",
    "docker compose up -d",
  ].join("\n");
  const section = "mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-8";
  const heading = "text-2xl font-semibold text-primary";

  return (
    <>
      <header className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 px-4 py-3">
        <strong className="mr-auto text-xl text-primary">WasteLog</strong>
        <LanguageToggle />
        <Button asChild variant="outline">
          <Link href="/login">{t("signIn")}</Link>
        </Button>
      </header>
      <main>
        <section className="bg-primary text-primary-foreground">
          <div className="mx-auto grid max-w-3xl gap-6 px-4 py-10 md:grid-cols-2 md:items-center">
            <div className="flex flex-col gap-4">
              <h1 className="text-3xl font-bold md:text-4xl">{t("hero.title")}</h1>
              <p className="text-lg">{t("hero.text")}</p>
              <div className="flex flex-wrap gap-2">
                {demoUrl && (
                  <Button asChild size="lg" className="bg-white text-primary hover:bg-accent">
                    <a href={demoUrl}>{t("hero.demo")}</a>
                  </Button>
                )}
                <Button asChild size="lg" variant="outline" className="bg-transparent text-white">
                  <a href="#install">{t("hero.install")}</a>
                </Button>
              </div>
            </div>
            <AppPreview label={t("hero.preview")} />
          </div>
        </section>

        <section className={section}>
          <h2 className={heading}>{t("problem.title")}</h2>
          <p>{t("problem.text")}</p>
          <a href={FORM_IV_URL} className="self-start text-primary underline">
            {t("problem.link")}
          </a>
        </section>

        <section className={section}>
          <h2 className={heading}>{t("how.title")}</h2>
          <ol className="grid gap-3 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step} className="rounded-lg border border-border p-4">
                <p className="text-3xl font-bold text-primary">{index + 1}</p>
                <h3 className="font-semibold">{t(`how.${step}.title`)}</h3>
                <p className="text-sm">{t(`how.${step}.text`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={section}>
          <h2 className={heading}>{t("features.title")}</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {FEATURES.map((feature) => (
              <li key={feature} className="rounded-md bg-muted p-3">
                {t(`features.${feature}`)}
              </li>
            ))}
          </ul>
        </section>

        <section className={section}>
          <h2 className={heading}>{t("audience.title")}</h2>
          <ul className="flex flex-wrap gap-2">
            {AUDIENCE.map((who) => (
              <li key={who} className="rounded-full border border-border px-3 py-1">
                {t(`audience.${who}`)}
              </li>
            ))}
          </ul>
        </section>

        <section className={section}>
          <h2 className={heading}>{t("privacy.title")}</h2>
          <p>{t("privacy.text")}</p>
        </section>

        <section id="install" className={section}>
          <h2 className={heading}>{t("install.title")}</h2>
          <p>{t("install.needs")}</p>
          <pre className="overflow-x-auto rounded-md bg-gray-900 p-4 text-sm text-gray-100">
            <code>{commands}</code>
          </pre>
          <p>{t("install.open")}</p>
          {repo && (
            <a href={`${repo}/blob/main/ADMIN_GUIDE.md`} className="self-start text-primary underline">
              {t("install.guide")}
            </a>
          )}
        </section>

        <section className={section}>
          <h2 className={heading}>{t("faq.title")}</h2>
          {FAQ.map((item) => (
            <details key={item} className="border-b border-border py-2">
              <summary className="cursor-pointer font-medium">{t(`faq.${item}.q`)}</summary>
              <p className="pt-2">{t(`faq.${item}.a`)}</p>
            </details>
          ))}
        </section>
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-x-4 gap-y-1 px-4 py-6 text-sm text-muted-foreground">
          {repo && (
            <a href={repo} className="underline">
              GitHub
            </a>
          )}
          <span>{t("footer.licence")}</span>
          {repo && (
            <a href={`${repo}/issues`} className="underline">
              {t("footer.contact")}
            </a>
          )}
        </div>
      </footer>
    </>
  );
}
