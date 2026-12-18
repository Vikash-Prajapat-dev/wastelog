import { getTranslations } from "next-intl/server";

import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/session";

export default async function HomePage() {
  const user = await requirePageUser();
  const t = await getTranslations();
  const ward = user.wardId ? await db.ward.findUnique({ where: { id: user.wardId } }) : null;

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("home.welcome", { name: user.name })}</h1>
      <p>{t(`roles.${user.role}`)}</p>
      {ward && <p>{t("home.yourWard", { ward: ward.name })}</p>}
      <p className="text-muted-foreground">{t("home.entryLater")}</p>
    </>
  );
}
