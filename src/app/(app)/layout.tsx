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
    ...(user.role === "ADMIN"
      ? (["hospital", "wards", "categories", "users"] as const).map((page) => ({
          href: `/admin/${page}`,
          label: t(`nav.${page}`),
        }))
      : []),
  ];

  return (
    <>
      <header className="flex flex-wrap items-center gap-3 border-b border-border p-3 print:hidden">
        <strong className="text-primary">{t("app.name")}</strong>
        <nav className="flex flex-1 flex-wrap gap-1">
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
