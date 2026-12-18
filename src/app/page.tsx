import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

export default function HomePage() {
  const t = useTranslations();

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center gap-4 p-6">
      <h1 className="text-3xl font-semibold text-primary">{t("app.name")}</h1>
      <p className="text-lg">{t("app.tagline")}</p>
      <p className="text-muted-foreground">{t("home.status")}</p>
      <Button asChild size="lg">
        <a href="/api/health">{t("home.health")}</a>
      </Button>
    </main>
  );
}
