"use server";

import { redirect } from "next/navigation";
import { AuthError } from "next-auth";

import { TooManyAttempts, signIn } from "@/lib/auth";
import { DEMO_LOGINS, demoPassword, isDemo } from "@/lib/demo";
import { safeNext } from "@/lib/safe-next";

export type LoginState = { error: "invalid" | "rateLimited" } | null;

// Public: this is the sign-in form itself.
export async function logIn(_state: LoginState, formData: FormData): Promise<LoginState> {
  try {
    await signIn("credentials", {
      phone: String(formData.get("phone") ?? ""),
      password: String(formData.get("password") ?? ""),
      redirectTo: safeNext(formData.get("next")),
    });
    return null;
  } catch (error) {
    if (error instanceof TooManyAttempts) return { error: "rateLimited" };
    if (error instanceof AuthError) return { error: "invalid" };
    // A successful sign-in redirects by throwing.
    throw error;
  }
}

// Public, and only on the demo: signs in as one of the shared sample accounts.
export async function demoLogIn(formData: FormData): Promise<void> {
  const account = DEMO_LOGINS.find(({ phone }) => phone === formData.get("phone"));
  if (!isDemo() || !account) redirect("/login");
  await signIn("credentials", { phone: account.phone, password: demoPassword(), redirectTo: "/home" });
}
