import { useLocale, useTranslations } from "next-intl";

import { setLocale } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function LanguageToggle() {
  const current = useLocale();
  const t = useTranslations("nav");

  return (
    <form action={setLocale} aria-label={t("language")} className="flex gap-1">
      {[
        ["en", "English"],
        ["hi", "हिन्दी"],
      ].map(([locale, label]) => (
        <Button
          key={locale}
          name="locale"
          value={locale}
          lang={locale}
          aria-pressed={current === locale}
          variant={current === locale ? "default" : "outline"}
        >
          {label}
        </Button>
      ))}
    </form>
  );
}
