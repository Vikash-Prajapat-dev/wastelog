export async function register() {
  // Only the long-running server has a timer to keep; serverless hosts do not.
  if (process.env.NEXT_RUNTIME === "nodejs" && !process.env.VERCEL) {
    const { startStorageFlagJob } = await import("@/lib/storage-flags");
    startStorageFlagJob();
  }
}
