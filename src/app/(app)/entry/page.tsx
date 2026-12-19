import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import { EntryPad } from "@/components/entry-pad";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { findEntries } from "@/lib/entries";
import { formatTime } from "@/lib/format";
import { requirePageUser } from "@/lib/session";
import { exactKg, istDate, istDayRange } from "@/lib/totals";

export default async function EntryPage({ searchParams }: { searchParams: Promise<{ ward?: string }> }) {
  const user = await requirePageUser(["WARD", "OFFICER", "ADMIN"]);
  const requested = (await searchParams).ward;
  const t = await getTranslations();
  const locale = await getLocale();

  // Ward staff always get their own ward, whatever the address bar says.
  const wardId = user.role === "WARD" ? user.wardId : requested;
  const ward = wardId ? await db.ward.findUnique({ where: { id: wardId } }) : null;

  if (!ward?.active) {
    if (user.role === "WARD") return <p role="alert">{t("entry.noWard")}</p>;
    const wards = await db.ward.findMany({ where: { active: true }, orderBy: { name: "asc" } });
    return (
      <>
        <h1 className="text-2xl font-semibold">{t("entry.chooseWard")}</h1>
        {wards.map((item) => (
          <Button key={item.id} asChild variant="outline" size="lg">
            <Link href={`/entry?ward=${item.id}`}>{item.name}</Link>
          </Button>
        ))}
      </>
    );
  }

  const [categories, entries] = await Promise.all([
    db.category.findMany({ where: { active: true }, orderBy: { code: "asc" } }),
    findEntries(istDayRange(istDate(new Date())), ward.id),
  ]);
  const recent = entries.filter((entry) => !entry.correctedBy).slice(0, 8);
  const label = (category: { labelEn: string; labelHi: string }) =>
    locale === "hi" ? category.labelHi : category.labelEn;

  return (
    <>
      <h1 className="text-2xl font-semibold">{ward.name}</h1>
      {requested && requested !== ward.id && <p role="alert">{t("scan.otherWard")}</p>}
      <EntryPad
        key={ward.id}
        wardId={ward.id}
        categories={categories.map((category) => ({
          id: category.id,
          label: label(category),
          colour: category.colour,
        }))}
      />
      <h2 className="text-lg font-medium">{t("entry.recent")}</h2>
      {recent.length === 0 && <p className="text-muted-foreground">{t("today.empty")}</p>}
      <ul className="flex flex-col gap-1">
        {recent.map((entry) => (
          <li key={entry.id} className="flex justify-between gap-2 border-b border-border py-1">
            <span>
              {formatTime(entry.at, locale)} · {label(entry.category)}
            </span>
            <span className="tabular-nums">
              {exactKg(entry.grams)} kg · {t("today.bags", { count: entry.bags })}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
