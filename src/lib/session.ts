import type { Role } from "@prisma/client";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export interface CurrentUser {
  id: string;
  name: string;
  role: Role;
  wardId: string | null;
}

/**
 * Reads the user from the database on every request, so a deactivated account,
 * a changed role or a reset password takes effect at once.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = (await auth()) as { uid?: string; sv?: number } | null;
  if (!session?.uid) return null;

  const user = await db.user.findUnique({ where: { id: session.uid } });
  if (!user || !user.active || user.sessionVersion !== session.sv) return null;

  return { id: user.id, name: user.name, role: user.role, wardId: user.wardId };
}

/** For pages: sends visitors to sign in, and signed-in users without the role to /forbidden. */
export async function requirePageUser(roles?: readonly Role[], next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  if (roles && !roles.includes(user.role)) redirect("/forbidden");
  return user;
}
