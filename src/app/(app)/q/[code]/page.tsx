import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/session";

/** Where a ward's QR sticker leads. It opens quick entry for that ward. */
export default async function ScanPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await requirePageUser(["WARD", "OFFICER", "ADMIN"], `/q/${code}`);
  const t = await getTranslations();
  const ward = await db.ward.findUnique({ where: { qrCode: code } });

  if (!ward || !ward.active) return <p role="alert">{t("scan.unknown")}</p>;
  if (user.role === "WARD" && user.wardId !== ward.id) return <p role="alert">{t("scan.otherWard")}</p>;

  redirect(`/entry?ward=${ward.id}`);
}
