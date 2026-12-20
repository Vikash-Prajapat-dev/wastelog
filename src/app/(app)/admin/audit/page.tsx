import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { AUDIT_PAGE, auditEntries } from "@/lib/audit-data";
import { backupStatus } from "@/lib/backup-status";
import { formatDateTime } from "@/lib/format";
import { requirePageUser } from "@/lib/session";

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  await requirePageUser(["ADMIN"]);
  const t = await getTranslations();
  const locale = await getLocale();
  const { before } = await searchParams;
  const cursor = before && !Number.isNaN(Date.parse(before)) ? new Date(before) : undefined;
  const [entries, backup] = await Promise.all([auditEntries(cursor), backupStatus()]);

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("audit.title")}</h1>
      {backup && (
        <p
          className={`rounded-md border p-2 text-sm font-medium ${
            backup.state === "ok" ? "border-border" : "border-red-700 text-red-700"
          }`}
        >
          {backup.last
            ? t(`backup.${backup.state}`, { when: formatDateTime(backup.last, locale), count: backup.count })
            : t("backup.none")}
        </p>
      )}
      {entries.length === 0 && <p className="text-muted-foreground">{t("records.empty")}</p>}
      <ul className="flex flex-col">
        {entries.map((entry) => (
          <li key={entry.id} className="border-b border-border py-1 text-sm">
            <p>
              {formatDateTime(entry.at, locale)} · {entry.actor?.name ?? t("audit.system")}
            </p>
            <p className="font-medium">
              {t.has(`auditActions.${entry.action}`) ? t(`auditActions.${entry.action}`) : entry.action}
              {" · "}
              {t.has(`auditEntities.${entry.entity}`) ? t(`auditEntities.${entry.entity}`) : entry.entity}
            </p>
            {entry.meta !== null && <p className="break-all text-muted-foreground">{JSON.stringify(entry.meta)}</p>}
          </li>
        ))}
      </ul>
      {entries.length === AUDIT_PAGE && (
        <Button asChild variant="outline" className="self-start">
          <Link href={`/admin/audit?before=${entries.at(-1)!.at.toISOString()}`}>{t("audit.older")}</Link>
        </Button>
      )}
    </>
  );
}
