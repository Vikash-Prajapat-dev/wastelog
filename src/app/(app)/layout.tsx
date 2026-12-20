import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { logOut } from "@/app/actions";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { requirePageUser } from "@/lib/session";

// Each page inside also checks the role itself; this layout only draws the frame.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const t = await getTranslations();
  const links = [
    { href: "/home", label: t("nav.home") },
    ...(user.role !== "COLLECTOR"
      ? [
          { href: "/entry", label: t("nav.entry") },
          { href: "/today", label: t("nav.today") },
        ]
      : []),
    ...(user.role === "OFFICER" || user.role === "ADMIN"
      ? [{ href: "/storage", label: t("nav.storage") }]
      : []),
    ...(user.role === "OFFICER" || user.role === "ADMIN"
      ? [
          { href: "/dashboard", label: t("nav.dashboard") },
          { href: "/report", label: t("nav.report") },
        ]
      : []),
    ...(user.role === "OFFICER" ? [{ href: "/pickups", label: t("nav.pickups") }] : []),
    ...(user.role === "OFFICER" || user.role === "WARD"
      ? [{ href: "/incidents", label: t("nav.incidents") }]
      : []),
    ...(user.role === "OFFICER" ? [{ href: "/trainings", label: t("nav.trainings") }] : []),
    ...(user.role === "ADMIN"
      ? (["hospital", "wards", "categories", "users"] as const).map((page) => ({
          href: `/admin/${page}`,
          label: t(`nav.${page}`),
        })).concat({ href: "/admin/audit", label: t("nav.audit") })
      : []),
  ];

  return (
    <>
      <header className="flex flex-wrap items-center gap-2 border-b border-border p-3 print:hidden">
        <strong className="mr-auto text-primary md:mr-0">{t("app.name")}</strong>
        <nav className="order-last flex w-full gap-1 overflow-x-auto md:order-none md:w-auto md:flex-1 md:flex-wrap">
          {links.map((link) => (
            <Button key={link.href} asChild variant="ghost">
              <Link href={link.href}>{link.label}</Link>
            </Button>
          ))}
        </nav>
        <LanguageToggle />
        <form action={logOut}>
          <Button variant="outline">{t("nav.signOut")}</Button>
        </form>
      </header>
      <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4">{children}</main>
    </>
  );
}
