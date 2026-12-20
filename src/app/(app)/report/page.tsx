import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { ApiForm, type Field } from "@/components/api-form";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { INPUT_KEYS } from "@/lib/form-iv";
import { annualReport, reportYears } from "@/lib/report-data";
import { requirePageUser } from "@/lib/session";

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  await requirePageUser(["OFFICER", "ADMIN"]);
  const t = await getTranslations();
  const years = await reportYears();
  const asked = Number((await searchParams).year);
  // The report due by 30 June is for last year, so start there when it has records.
  const year = years.includes(asked) ? asked : (years[1] ?? years[0]!);
  const { rows, saved } = await annualReport(year);
  const inputLabel = (name: string) => {
    const equipment = /^eq(\d+)(Units|Capacity|Quantity)$/.exec(name);
    return equipment
      ? t(`formInputs.equipment${equipment[2]}`, { name: t(`equipment.${equipment[1]}`) })
      : t(`formInputs.${name}`);
  };

  return (
    <>
      <h1 className="text-2xl font-semibold print:hidden">{t("report.title")}</h1>
      <p className="rounded-md border-2 border-border p-2 text-sm font-medium">{t("report.note")}</p>
      <nav className="flex flex-wrap gap-1 print:hidden">
        {years.map((item) => (
          <Button key={item} asChild variant={item === year ? "default" : "outline"}>
            <Link href={`/report?year=${item}`}>{item}</Link>
          </Button>
        ))}
      </nav>
      {year >= years[0]! && <p className="text-sm print:hidden">{t("report.unfinished")}</p>}
      <div className="flex flex-wrap gap-2 print:hidden">
        <PrintButton label={t("common.print")} />
        <Button asChild variant="outline">
          <a href={`/api/export/annual.csv?year=${year}`}>{t("report.csv")}</a>
        </Button>
      </div>

      {/* The form itself stays in English: it is what the board receives. */}
      <article lang="en" className="flex flex-col gap-2 text-sm">
        <h2 className="text-center text-lg font-bold">
          Form IV (See rule 13)
          <br />
          Annual Report, January to December {year}
        </h2>
        <table className="w-full border-collapse">
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className={row.heading ? "font-semibold" : undefined}>
                <td className="w-12 border border-border p-1 align-top">{row.no}</td>
                <td className="border border-border p-1 align-top">{row.label}</td>
                <td className="border border-border p-1 align-top">
                  {row.values.length > 1 ? (
                    <div className="grid auto-cols-fr grid-flow-col gap-2">
                      {row.values.map((value, column) => (
                        <span key={column}>{value}</span>
                      ))}
                    </div>
                  ) : (
                    row.values[0]
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2">
          Certified that the above report is for the period from 1 January {year} to 31 December {year}.
        </p>
        <div className="mt-10 flex justify-between gap-4">
          <p>
            Date: {saved.certifiedOn}
            <br />
            Place: {saved.certifiedPlace}
          </p>
          <p className="border-t border-foreground pt-1">
            Name and Signature of the Head of the Institution
            <br />
            {saved.certifiedBy}
          </p>
        </div>
      </article>

      <section className="flex flex-col gap-3 print:hidden">
        <h2 className="text-lg font-medium">{t("report.details", { year })}</h2>
        {saved.copiedFrom && (
          <p className="text-sm font-medium text-red-700">{t("report.copied", { year: saved.copiedFrom })}</p>
        )}
        <ApiForm
          key={year}
          url={`/api/reports/annual?year=${year}`}
          method="POST"
          submitLabel={t("common.save")}
          fields={[
            ...INPUT_KEYS.map(
              (name): Field => ({ name, label: inputLabel(name), defaultValue: saved.values[name] }),
            ),
            { name: "certifiedBy", label: t("report.certifiedBy"), defaultValue: saved.certifiedBy },
            { name: "certifiedOn", label: t("report.certifiedOn"), type: "date", defaultValue: saved.certifiedOn },
            { name: "certifiedPlace", label: t("report.certifiedPlace"), defaultValue: saved.certifiedPlace },
          ]}
        />
      </section>
    </>
  );
}
