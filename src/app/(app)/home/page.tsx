import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";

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
      {user.role !== "COLLECTOR" && (
        <>
          <Button asChild className="h-16 text-xl">
            <Link href="/entry">{t("nav.entry")}</Link>
          </Button>
          <Button asChild variant="outline" className="h-16 text-xl">
            <Link href="/today">{t("nav.today")}</Link>
          </Button>
          {user.role !== "ADMIN" && (
            <Button asChild variant="outline" className="h-16 text-xl">
              <Link href="/incidents">{t("home.reportIncident")}</Link>
            </Button>
          )}
        </>
      )}
    </>
  );
}
