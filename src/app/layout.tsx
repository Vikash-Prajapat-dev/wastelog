import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Devanagari } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";

import { ServiceWorker } from "@/components/service-worker";
import { isDemo } from "@/lib/demo";

import "./globals.css";

// Downloaded when the app is built and served by it, so no internet is needed to use them.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
// Not preloaded: English screens only need it for the language button.
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari", preload: false });

// The sections that browser-side components read. Server pages have them all.
const CLIENT_MESSAGES = ["common", "errors", "fields", "entry", "login"];

export const metadata: Metadata = {
  title: "WasteLog: bio-medical waste register",
  description: "Free bio-medical waste register for hospitals and clinics",
  appleWebApp: { capable: true, title: "WasteLog" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#0f766e" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations("demo");
  const all = await getMessages();
  const messages = Object.fromEntries(CLIENT_MESSAGES.map((key) => [key, all[key]]));

  return (
    <html lang={locale} className={`${inter.variable} ${devanagari.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        {isDemo() && (
          <p className="bg-amber-200 p-2 text-center text-sm font-semibold text-gray-900 print:hidden">
            {t("banner")}
          </p>
        )}
        <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
