import { readdir, stat } from "node:fs/promises";
import path from "node:path";

const STALE_MS = 48 * 3_600_000;

/** Null where this install has no backup folder to look at. */
export async function backupStatus(now = new Date()) {
  const dir = process.env.BACKUP_DIR;
  if (!dir) return null;
  const names = await readdir(dir).catch(() => []);
  const times = await Promise.all(
    names
      .filter((name) => /^wastelog-.*\.dump\.gpg$/.test(name))
      .map(async (name) => (await stat(path.join(dir, name))).mtime.getTime()),
  );
  const last = times.length ? new Date(Math.max(...times)) : null;
  return {
    last,
    count: times.length,
    state: !last ? ("none" as const) : now.getTime() - last.getTime() > STALE_MS ? ("stale" as const) : ("ok" as const),
  };
}
