import { handlers } from "@/lib/auth";

// Public by design: this is how people sign in and out.
export const { GET, POST } = handlers;
