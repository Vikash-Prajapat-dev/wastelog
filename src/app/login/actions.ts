"use server";

import { AuthError } from "next-auth";

import { TooManyAttempts, signIn } from "@/lib/auth";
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
