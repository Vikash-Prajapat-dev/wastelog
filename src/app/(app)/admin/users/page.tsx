import { getTranslations } from "next-intl/server";

import { ApiForm, type Field } from "@/components/api-form";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/session";
import { publicUser } from "@/lib/users";
import { ROLES } from "@/lib/validation";

export default async function UsersPage() {
  await requirePageUser(["ADMIN"]);
  const t = await getTranslations();
  const [users, wards] = await Promise.all([
    db.user.findMany({ select: publicUser, orderBy: { name: "asc" } }),
    db.ward.findMany({ orderBy: { name: "asc" } }),
  ]);

  const fields = (user?: (typeof users)[number]): Field[] => [
    { name: "name", label: t("fields.name"), defaultValue: user?.name, required: true },
    { name: "phone", label: t("fields.phone"), type: "tel", defaultValue: user?.phone, required: true },
    {
      name: "role",
      label: t("fields.role"),
      type: "select",
      defaultValue: user?.role ?? "WARD",
      options: ROLES.map((value) => ({ value, label: t(`roles.${value}`) })),
    },
    {
      name: "wardId",
      label: t("fields.wardId"),
      type: "select",
      defaultValue: user?.wardId,
      options: [
        { value: "", label: t("common.none") },
        ...wards
          .filter((ward) => ward.active || ward.id === user?.wardId)
          .map((ward) => ({ value: ward.id, label: ward.name })),
      ],
    },
    {
      name: "password",
      label: t(user ? "fields.newPassword" : "fields.password"),
      type: "password",
      required: !user,
    },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("users.title")}</h1>
      {users.map((user) => (
        <details key={user.id} className="rounded-md border border-border p-3">
          <summary className="cursor-pointer">
            {user.name} · {t(`roles.${user.role}`)} · {user.phone}
            {!user.active && ` · ${t("common.inactive")}`}
          </summary>
          <div className="pt-3">
            <ApiForm
              url={`/api/admin/users/${user.id}`}
              method="PATCH"
              submitLabel={t("common.save")}
              fields={[
                ...fields(user),
                { name: "active", label: t("fields.active"), type: "checkbox", defaultValue: user.active },
              ]}
            />
          </div>
        </details>
      ))}
      <h2 className="text-lg font-medium">{t("users.add")}</h2>
      <ApiForm url="/api/admin/users" method="POST" submitLabel={t("common.add")} fields={fields()} resetOnSuccess />
    </>
  );
}
