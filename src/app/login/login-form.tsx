"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { logIn } from "./actions";

const inputClass =
  "w-full rounded-md border border-input px-3 py-3 text-lg outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function LoginForm({ next }: { next: string }) {
  const t = useTranslations("login");
  const [state, action, pending] = useActionState(logIn, null);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{t("phone")}</span>
        <input name="phone" type="tel" autoComplete="username" required className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{t("password")}</span>
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </label>
      {state && (
        <p role="alert" className="text-sm text-red-700">
          {t(state.error)}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
