import { getTranslations } from "next-intl/server";
import QRCode from "qrcode";

import { PrintButton } from "@/components/print-button";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/session";

export default async function QrSheetPage() {
  await requirePageUser(["ADMIN"]);
  const t = await getTranslations();
  const base = (process.env.APP_URL || "http://localhost:3010").replace(/\/+$/, "");
  const wards = await db.ward.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  const stickers = await Promise.all(
    wards.map(async (ward) => ({
      ward,
      // SVG drawn by the QR library from our own URL; no user markup goes in.
      svg: await QRCode.toString(`${base}/q/${ward.qrCode}`, { type: "svg", margin: 1 }),
    })),
  );

  return (
    <>
      <h1 className="text-2xl font-semibold print:hidden">{t("qr.title")}</h1>
      {/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(base) && (
        <p role="alert" className="text-red-700 print:hidden">
          {t("qr.localhost")}
        </p>
      )}
      <PrintButton label={t("common.print")} />
      <ul className="grid grid-cols-2 gap-4">
        {stickers.map(({ ward, svg }) => (
          <li key={ward.id} className="break-inside-avoid rounded-md border border-border p-3 text-center">
            <div className="mx-auto max-w-48" dangerouslySetInnerHTML={{ __html: svg }} />
            <p className="text-lg font-semibold">{ward.name}</p>
            <p className="text-sm">{t("qr.scan")}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
