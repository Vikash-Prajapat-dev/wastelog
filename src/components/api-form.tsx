"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { exactKg, kgToGrams } from "@/lib/totals";

export interface Field {
  name: string;
  label: string;
  type?: "text" | "tel" | "password" | "number" | "date" | "datetime-local" | "color" | "textarea" | "select" | "checkbox" | "kg";
  defaultValue?: string | number | boolean | null;
  options?: ReadonlyArray<{ value: string; label: string }>;
  required?: boolean;
}

const inputClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** A form that sends its fields as JSON to an API route, which does the validation. */
export function ApiForm({
  url,
  method,
  fields,
  submitLabel,
  successHref,
  resetOnSuccess = false,
  body: extra,
}: {
  url: string;
  method: "POST" | "PATCH";
  fields: readonly Field[];
  submitLabel: string;
  successHref?: string;
  resetOnSuccess?: boolean;
  /** Sent with the fields, for values the user does not type. */
  body?: Record<string, string>;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function describe(body: { error?: { code?: string; fields?: string[] } } | null) {
    const code = body?.error?.code ?? "";
    const message = t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.generic");
    const labels = body?.error?.fields?.map(
      (name) => fields.find((field) => field.name === name)?.label ?? name,
    );
    return labels?.length ? `${message}: ${labels.join(", ")}` : message;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (field: Field) => {
      if (field.type === "checkbox") return data.has(field.name);
      const text = String(data.get(field.name) ?? "");
      // Typed kilograms are sent as whole grams; anything unreadable is refused by the server.
      if (field.type === "kg") return text === "" ? "" : (kgToGrams(text) ?? "invalid");
      return text;
    };
    const body = { ...extra, ...Object.fromEntries(fields.map((field) => [field.name, value(field)])) };

    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        setError(describe(await response.json().catch(() => null)));
      } else if (successHref) {
        router.push(successHref);
      } else {
        setSaved(true);
        if (resetOnSuccess) form.reset();
        router.refresh();
      }
    } catch {
      setError(t("errors.generic"));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {fields.map(({ name, label, type = "text", defaultValue, options, required }) => {
        if (type === "checkbox") {
          return (
            <label key={name} className="flex items-center gap-2">
              <input type="checkbox" name={name} defaultChecked={Boolean(defaultValue)} className="size-5" />
              {label}
            </label>
          );
        }
        const shared = {
          name,
          required,
          className: inputClass,
          defaultValue:
            defaultValue == null ? "" : type === "kg" ? exactKg(Number(defaultValue)) : String(defaultValue),
        };
        return (
          <label key={name} className="flex flex-col gap-1">
            <span className="text-sm font-medium">{label}</span>
            {type === "select" ? (
              <select {...shared}>
                {options?.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : type === "textarea" ? (
              <textarea {...shared} rows={3} />
            ) : (
              <input
                {...shared}
                type={type === "kg" ? "text" : type}
                inputMode={type === "kg" ? "decimal" : undefined}
                className={type === "color" ? "h-10 w-20" : inputClass}
                autoComplete={type === "password" ? "new-password" : "off"}
              />
            )}
          </label>
        );
      })}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm text-primary">
          {t("common.saved")}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending} className="self-start">
        {submitLabel}
      </Button>
    </form>
  );
}
