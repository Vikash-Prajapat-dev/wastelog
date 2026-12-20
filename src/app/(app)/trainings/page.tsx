import { getLocale, getTranslations } from "next-intl/server";

import { ApiForm, type Field } from "@/components/api-form";
import { RecordCard } from "@/components/record-card";
import { formatDay } from "@/lib/format";
import { findTrainings } from "@/lib/logs";
import { requirePageUser } from "@/lib/session";
import { istDate } from "@/lib/totals";

export default async function TrainingsPage() {
  await requirePageUser(["OFFICER"]);
  const t = await getTranslations();
  const locale = await getLocale();
  const trainings = await findTrainings();
  const day = (date: Date) => date.toISOString().slice(0, 10);

  const fields = (training?: (typeof trainings)[number]): Field[] => [
    {
      name: "date",
      label: t("fields.date"),
      type: "date",
      defaultValue: training ? day(training.date) : istDate(new Date()),
      required: true,
    },
    { name: "topic", label: t("fields.topic"), defaultValue: training?.topic, required: true },
    { name: "trainer", label: t("fields.trainer"), defaultValue: training?.trainer, required: true },
    {
      name: "attendeesCount",
      label: t("fields.attendeesCount"),
      type: "number",
      defaultValue: training?.attendeesCount,
      required: true,
    },
    { name: "notes", label: t("fields.notes"), type: "textarea", defaultValue: training?.notes },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("trainings.title")}</h1>
      <ApiForm url="/api/trainings" method="POST" submitLabel={t("common.save")} resetOnSuccess fields={fields()} />

      <h2 className="text-lg font-medium">{t("trainings.history")}</h2>
      {trainings.length === 0 && <p className="text-muted-foreground">{t("records.empty")}</p>}
      <ul className="flex flex-col">
        {trainings.map((training) => (
          <RecordCard
            key={training.id}
            record={training}
            correction={{ url: "/api/trainings", fields: fields(training) }}
          >
            <p className="font-medium">
              {formatDay(day(training.date), locale)} · {training.topic}
            </p>
            <p className="text-sm">
              {t("trainings.summary", { trainer: training.trainer, count: training.attendeesCount })}
            </p>
            {training.notes && <p className="text-sm">{training.notes}</p>}
          </RecordCard>
        ))}
      </ul>
    </>
  );
}
