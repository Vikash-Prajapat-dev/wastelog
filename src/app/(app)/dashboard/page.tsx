import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import { SplitChart, StackedChart } from "@/components/charts";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { monthlyReport, recentTrend, reportYears, TREND_DAYS } from "@/lib/report-data";
import { BIOMEDICAL, biomedicalGrams } from "@/lib/reports";
import { requirePageUser } from "@/lib/session";
import { CATEGORY_CODES, formatKg, istDate, type CategoryTotals } from "@/lib/totals";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  await requirePageUser(["OFFICER", "ADMIN"]);
  const t = await getTranslations();
  const locale = await getLocale();
  const years = await reportYears();
  const asked = Number((await searchParams).year);
  const year = years.includes(asked) ? asked : years[0]!;
  const [report, trend, categories] = await Promise.all([
    monthlyReport(year),
    recentTrend(),
    db.category.findMany(),
  ]);
  const today = istDate(new Date());
  const byCode = new Map(categories.map((category) => [category.code, category]));
  const label = (code: (typeof CATEGORY_CODES)[number]) => {
    const category = byCode.get(code);
    return (locale === "hi" ? category?.labelHi : category?.labelEn) ?? code;
  };
  const colour = (code: (typeof CATEGORY_CODES)[number]) => byCode.get(code)?.colour ?? "#6B7280";
  // General waste far outweighs the rest, so the stacked charts leave it out.
  const series = BIOMEDICAL.map((code) => ({ code, label: label(code), colour: colour(code) }));
  const stack = (name: string, totals: CategoryTotals) => ({
    label: name,
    ...Object.fromEntries(BIOMEDICAL.map((code) => [code, totals[code].grams / 1000])),
  });
  const monthName = (month: string) =>
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "short" }).format(new Date(`${month}-01T00:00:00Z`));
  const perBed = report.biomedicalKgPerBedPerDay;
  const tiles = [
    [t("dashboard.biomedical"), `${formatKg(biomedicalGrams(report.totals))} kg`],
    [t("dashboard.perBed"), perBed === null ? "—" : `${perBed.toFixed(3)} kg`],
    [t("dashboard.general"), `${formatKg(report.totals.GENERAL.grams)} kg`],
    [t("dashboard.today"), `${formatKg(biomedicalGrams(trend.byDay.at(-1)!.totals))} kg`],
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("dashboard.title")}</h1>
      <nav className="flex flex-wrap gap-1">
        {years.map((item) => (
          <Button key={item} asChild variant={item === year ? "default" : "outline"}>
            <Link href={`/dashboard?year=${item}`}>{item}</Link>
          </Button>
        ))}
      </nav>
      <dl className="grid grid-cols-2 gap-2">
        {tiles.map(([name, value]) => (
          <div key={name} className="rounded-md border border-border p-3">
            <dt className="text-sm text-muted-foreground">{name}</dt>
            <dd className="text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {report.from && (
        <p className="text-sm text-muted-foreground">
          {t("dashboard.covers", {
            from: formatDay(report.from, locale),
            to: formatDay(report.to!, locale),
            beds: report.beds,
          })}
        </p>
      )}

      <h2 className="text-lg font-medium">{t("dashboard.trend", { days: TREND_DAYS })}</h2>
      <StackedChart
        series={series}
        data={trend.byDay.map((day) => stack(day.date.slice(8), day.totals))}
      />

      <h2 className="text-lg font-medium">{t("dashboard.split", { year })}</h2>
      <SplitChart
        data={BIOMEDICAL.map((code) => ({
          label: label(code),
          colour: colour(code),
          kg: report.totals[code].grams / 1000,
        }))}
      />

      <h2 className="text-lg font-medium">{t("dashboard.monthly", { year })}</h2>
      <StackedChart series={series} data={report.byMonth.map((row) => stack(monthName(row.month), row.totals))} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <caption className="text-left text-muted-foreground">{t("dashboard.inKg")}</caption>
          <thead>
            <tr className="border-b border-border text-right">
              <th className="py-1 text-left font-medium">{t("dashboard.month")}</th>
              {CATEGORY_CODES.map((code) => (
                <th key={code} className="px-1 py-1 font-medium">
                  {label(code)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...report.byMonth.map((row) => [monthName(row.month), row.totals] as const),
              [t("dashboard.total"), report.totals] as const].map(([name, totals]) => (
              <tr key={name} className="border-b border-border text-right last:font-semibold">
                <td className="py-1 text-left">{name}</td>
                {CATEGORY_CODES.map((code) => (
                  <td key={code} className="px-1 py-1">
                    {formatKg(totals[code].grams)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="text-lg font-medium">{t("dashboard.redShare", { days: TREND_DAYS })}</h2>
      <p className="text-sm text-muted-foreground">{t("dashboard.redHint")}</p>
      {trend.redShare.length === 0 && <p className="text-muted-foreground">{t("records.empty")}</p>}
      <ul className="flex flex-col gap-1">
        {trend.redShare.slice(0, 5).map((row) => (
          <li key={row.ward} className="flex justify-between gap-2 border-b border-border py-1 text-sm">
            <span>{row.ward}</span>
            <span className="tabular-nums">
              {Math.round(row.share * 100)}% · {formatKg(row.red)} / {formatKg(row.total)} kg
            </span>
          </li>
        ))}
      </ul>

      <h2 className="text-lg font-medium">{t("dashboard.export")}</h2>
      <form action="/api/export/waste.csv" method="get" className="flex flex-wrap items-end gap-2">
        {(["from", "to"] as const).map((name) => (
          <label key={name} className="flex flex-col text-sm font-medium">
            {t(`dashboard.${name}`)}
            <input
              type="date"
              name={name}
              required
              defaultValue={name === "from" ? `${year}-01-01` : year === years[0] ? today : `${year}-12-31`}
              className="rounded-md border border-input px-3 py-2 text-base"
            />
          </label>
        ))}
        <Button type="submit">{t("dashboard.download")}</Button>
      </form>
    </>
  );
}
