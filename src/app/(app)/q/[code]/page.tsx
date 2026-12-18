import { getTranslations } from "next-intl/server";

import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/session";

/** Where a ward's QR sticker leads. Quick entry is added here in Phase 3. */
export default async function ScanPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await requirePageUser(["WARD", "OFFICER", "ADMIN"], `/q/${code}`);
  const t = await getTranslations();
  const ward = await db.ward.findUnique({ where: { qrCode: code } });

  if (!ward || !ward.active) return <p role="alert">{t("scan.unknown")}</p>;
  if (user.role === "WARD" && user.wardId !== ward.id) return <p role="alert">{t("scan.otherWard")}</p>;

  return (
    <>
      <h1 className="text-2xl font-semibold">{ward.name}</h1>
      <p className="text-muted-foreground">{t("home.entryLater")}</p>
    </>
  );
}
