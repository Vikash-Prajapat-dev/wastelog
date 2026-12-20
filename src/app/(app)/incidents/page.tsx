import { getLocale, getTranslations } from "next-intl/server";

import { ApiForm, type Field } from "@/components/api-form";
import { RecordCard } from "@/components/record-card";
import { db } from "@/lib/db";
import { dateTimeValue, formatDateTime } from "@/lib/format";
import { findIncidents } from "@/lib/logs";
import { requirePageUser } from "@/lib/session";
import { INCIDENT_KINDS } from "@/lib/validation";

export default async function IncidentsPage() {
  const user = await requirePageUser(["OFFICER", "WARD"]);
  const t = await getTranslations();
  const locale = await getLocale();
  const officer = user.role === "OFFICER";
  // Ward staff see their own ward only; an account with no ward sees nothing.
  const [incidents, wards] = await Promise.all([
    findIncidents(officer ? undefined : (user.wardId ?? "none")),
    officer ? db.ward.findMany({ orderBy: { name: "asc" } }) : [],
  ]);

  const fields = (incident?: (typeof incidents)[number]): Field[] => [
    {
      name: "at",
      label: t("fields.at"),
      type: "datetime-local",
      defaultValue: dateTimeValue(incident?.at ?? new Date()),
      required: true,
    },
    {
      name: "kind",
      label: t("fields.incidentKind"),
      type: "select",
      defaultValue: incident?.kind ?? "NEEDLE_STICK",
      options: INCIDENT_KINDS.map((kind) => ({ value: kind, label: t(`incidentKinds.${kind}`) })),
    },
    // Ward staff always report for their own ward, filled in by the server.
    ...(officer
      ? [
          {
            name: "wardId",
            label: t("fields.ward"),
            type: "select" as const,
            defaultValue: incident?.wardId,
            options: [
              { value: "", label: t("incidents.noWard") },
              ...wards
                .filter((ward) => ward.active || ward.id === incident?.wardId)
                .map((ward) => ({ value: ward.id, label: ward.name })),
            ],
          },
        ]
      : []),
    { name: "staffRef", label: t("fields.staffRef"), defaultValue: incident?.staffRef },
    {
      name: "description",
      label: t("fields.description"),
      type: "textarea",
      defaultValue: incident?.description,
      required: true,
    },
    {
      name: "actionTaken",
      label: t("fields.actionTaken"),
      type: "textarea",
      defaultValue: incident?.actionTaken,
      required: true,
    },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("incidents.title")}</h1>
      <p className="rounded-md border border-border p-2 text-sm font-medium">{t("incidents.privacy")}</p>
      <ApiForm url="/api/incidents" method="POST" submitLabel={t("common.save")} resetOnSuccess fields={fields()} />

      <h2 className="text-lg font-medium">{t("incidents.history")}</h2>
      {incidents.length === 0 && <p className="text-muted-foreground">{t("records.empty")}</p>}
      <ul className="flex flex-col">
        {incidents.map((incident) => (
          <RecordCard
            key={incident.id}
            record={incident}
            correction={officer ? { url: "/api/incidents", fields: fields(incident) } : undefined}
          >
            <p className="font-medium">
              {formatDateTime(incident.at, locale)} · {t(`incidentKinds.${incident.kind}`)}
            </p>
            <p className="text-sm">
              {[incident.ward?.name, incident.staffRef, t("incidents.reportedBy", { name: incident.reportedBy.name })]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p>{incident.description}</p>
            <p className="text-sm">{t("incidents.action", { text: incident.actionTaken })}</p>
          </RecordCard>
        ))}
      </ul>
    </>
  );
}
