import { ApiError } from "@/lib/api";

export const isDemo = () => process.env.DEMO_MODE === "true";

/** Sign-in accounts offered as one-tap buttons on the public demo. */
export const DEMO_LOGINS = [
  { role: "WARD", phone: "9000000003" },
  { role: "OFFICER", phone: "9000000002" },
  { role: "ADMIN", phone: "9000000001" },
] as const;

export const demoPassword = () => process.env.SEED_PASSWORD || "wastelog-demo";

/** Visitors share the demo accounts, so they must not be able to lock each other out. */
export function refuseInDemo() {
  if (isDemo()) throw new ApiError(403, "DEMO_LOCKED", "This cannot be changed in the demo");
}
