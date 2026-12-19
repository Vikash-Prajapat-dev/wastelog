"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { kgToGrams } from "@/lib/totals";
import { cn, textOn } from "@/lib/utils";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];
const MAX_GRAMS = 500_000;

export function EntryPad({
  wardId,
  categories,
}: {
  wardId: string;
  categories: ReadonlyArray<{ id: string; label: string; colour: string }>;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [bags, setBags] = useState(1);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const grams = kgToGrams(typed);
  const ready = categoryId !== null && grams !== null && grams > 0 && grams <= MAX_GRAMS;

  function press(key: string) {
    setMessage(null);
    setTyped((current) => {
      if (key === "⌫") return current.slice(0, -1);
      const next = current + key;
      // Only accept keys that keep it a readable weight.
      return next === "." ? "0." : kgToGrams(next) === null ? current : next;
    });
  }

  async function save() {
    if (!ready) return;
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/waste-entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wardId, categoryId, grams, bags }),
      });
      if (!response.ok) {
        const code = (await response.json().catch(() => null))?.error?.code;
        setMessage({ ok: false, text: t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.generic") });
        return;
      }
      const label = categories.find((category) => category.id === categoryId)?.label ?? "";
      setMessage({ ok: true, text: t("entry.saved", { kg: String(grams / 1000), category: label }) });
      setCategoryId(null);
      setTyped("");
      setBags(1);
      router.refresh();
    } catch {
      setMessage({ ok: false, text: t("errors.offline") });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("fields.categoryId")}>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            aria-pressed={categoryId === category.id}
            onClick={() => {
              setCategoryId(category.id);
              setMessage(null);
            }}
            className={cn(
              "min-h-16 rounded-lg border-2 border-border p-2 text-lg font-semibold",
              categoryId === category.id && "border-foreground ring-4 ring-ring",
            )}
            style={{ backgroundColor: category.colour, color: textOn(category.colour) }}
          >
            {categoryId === category.id && "✓ "}
            {category.label}
          </button>
        ))}
      </div>

      <output className="rounded-lg bg-muted p-3 text-right text-4xl font-semibold tabular-nums">
        {typed || "0"} kg
      </output>

      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <Button key={key} type="button" variant="outline" className="h-16 text-2xl" onClick={() => press(key)}>
            {key}
          </Button>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <span className="flex-1 text-lg">{t("fields.bags")}</span>
        <Button type="button" variant="outline" size="lg" aria-label="−" onClick={() => setBags(Math.max(1, bags - 1))}>
          −
        </Button>
        <span className="w-8 text-center text-2xl tabular-nums">{bags}</span>
        <Button type="button" variant="outline" size="lg" aria-label="+" onClick={() => setBags(Math.min(100, bags + 1))}>
          +
        </Button>
      </div>

      {/* Pinned so it is reachable on a small phone without scrolling. */}
      <div className="sticky bottom-0 bg-background py-2">
        <Button type="button" className="h-16 w-full text-xl" disabled={!ready || pending} onClick={save}>
          {t("common.save")}
        </Button>
      </div>

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={cn("text-lg font-medium", message.ok ? "text-primary" : "text-red-700")}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
