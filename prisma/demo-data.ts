// Invented demo data. Pure functions only, so the output can be unit tested.

export type CategoryCode = "YELLOW" | "RED" | "WHITE" | "BLUE" | "GENERAL";
export type WardKind = "WARD" | "OT" | "LAB" | "LAUNDRY" | "KITCHEN" | "OTHER";

export const DEMO_CATEGORIES: ReadonlyArray<{
  code: CategoryCode;
  labelEn: string;
  labelHi: string;
  colour: string;
}> = [
  { code: "YELLOW", labelEn: "Yellow", labelHi: "पीला", colour: "#FACC15" },
  { code: "RED", labelEn: "Red", labelHi: "लाल", colour: "#DC2626" },
  { code: "WHITE", labelEn: "White (sharps)", labelHi: "सफ़ेद (नुकीला)", colour: "#F9FAFB" },
  { code: "BLUE", labelEn: "Blue (glass)", labelHi: "नीला (काँच)", colour: "#2563EB" },
  { code: "GENERAL", labelEn: "General solid waste", labelHi: "सामान्य ठोस कचरा", colour: "#6B7280" },
];

/** Average grams per day for each category a waste point produces. */
export const DEMO_WARDS: ReadonlyArray<{
  name: string;
  kind: WardKind;
  qrCode: string;
  daily: Partial<Record<CategoryCode, number>>;
}> = [
  {
    name: "General Ward A",
    kind: "WARD",
    qrCode: "demo-ward-a",
    daily: { YELLOW: 3500, RED: 3000, WHITE: 500, BLUE: 700, GENERAL: 28000 },
  },
  {
    name: "General Ward B",
    kind: "WARD",
    qrCode: "demo-ward-b",
    daily: { YELLOW: 3200, RED: 2800, WHITE: 450, BLUE: 650, GENERAL: 26000 },
  },
  {
    name: "ICU",
    kind: "WARD",
    qrCode: "demo-icu",
    daily: { YELLOW: 2600, RED: 2900, WHITE: 600, BLUE: 500, GENERAL: 9000 },
  },
  {
    name: "Maternity Ward",
    kind: "WARD",
    qrCode: "demo-maternity",
    daily: { YELLOW: 3800, RED: 2000, WHITE: 300, BLUE: 300, GENERAL: 16000 },
  },
  {
    name: "Operation Theatre",
    kind: "OT",
    qrCode: "demo-ot",
    daily: { YELLOW: 5500, RED: 3200, WHITE: 700, BLUE: 600, GENERAL: 8000 },
  },
  {
    name: "Pathology Lab",
    kind: "LAB",
    qrCode: "demo-lab",
    daily: { YELLOW: 1800, RED: 1400, WHITE: 350, BLUE: 900, GENERAL: 4000 },
  },
  { name: "Laundry", kind: "LAUNDRY", qrCode: "demo-laundry", daily: { YELLOW: 600, GENERAL: 5000 } },
  { name: "Kitchen", kind: "KITCHEN", qrCode: "demo-kitchen", daily: { GENERAL: 45000 } },
];

export interface DemoEntry {
  wardIndex: number;
  category: CategoryCode;
  grams: number;
  bags: number;
  at: Date;
  /** Index of the entry this one corrects, if any. Always earlier in the list. */
  corrects?: number;
  reason?: string;
}

export interface DemoPickup {
  at: Date;
  lines: Array<{ category: CategoryCode; grams: number }>;
}

const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 330 * 60_000;
const DAYS = 365;
const PICKUP_COUNT = 24;
const BIOMEDICAL: ReadonlyArray<CategoryCode> = ["YELLOW", "RED", "WHITE", "BLUE"];

/** Small seeded generator (mulberry32) so every seed run invents the same figures. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Midnight IST of the day containing `instant`, as a UTC timestamp. */
export function startOfIstDay(instant: Date): number {
  return Math.floor((instant.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
}

/** A year of entries and 24 pick-ups ending at `now`. Nothing is dated in the future. */
export function buildDemoActivity(now: Date): { entries: DemoEntry[]; pickups: DemoPickup[] } {
  const random = createRandom(20261218);
  const vary = (base: number, spread: number) =>
    Math.round(base * (1 - spread + random() * spread * 2));
  const firstDay = startOfIstDay(now) - (DAYS - 1) * DAY_MS;

  const entries: DemoEntry[] = [];
  const pickups: DemoPickup[] = [];
  const uncollected = new Map<CategoryCode, number>();
  let nextPickup = 1;

  for (let day = 0; day < DAYS; day++) {
    const dayStart = firstDay + day * DAY_MS;

    DEMO_WARDS.forEach((ward, wardIndex) => {
      for (const { code } of DEMO_CATEGORIES) {
        const base = ward.daily[code];
        if (base === undefined) continue;

        // Morning round, 08:00 to 11:00 IST.
        const at = new Date(dayStart + 8 * 3_600_000 + Math.floor(random() * 180) * 60_000);
        const grams = vary(base, 0.3);
        const bags = Math.max(1, Math.round(grams / 3000));
        const correct = random() < 0.003;
        if (at > now) continue;

        entries.push({ wardIndex, category: code, grams, bags, at });
        let effective = grams;

        if (correct) {
          effective = Math.round(grams * 0.9);
          entries.push({
            wardIndex,
            category: code,
            grams: effective,
            bags,
            at,
            corrects: entries.length - 1,
            reason: "Scale was not zeroed before weighing",
          });
        }

        if (BIOMEDICAL.includes(code)) {
          uncollected.set(code, (uncollected.get(code) ?? 0) + effective);
        }
      }
    });

    // Pick-ups are spread evenly; each takes what was logged since the last one.
    if (day === Math.floor((nextPickup * (DAYS - 1)) / PICKUP_COUNT) - 1) {
      pickups.push({
        at: new Date(dayStart + 12 * 3_600_000),
        lines: BIOMEDICAL.map((category) => ({
          category,
          grams: vary(uncollected.get(category) ?? 0, 0.02),
        })),
      });
      uncollected.clear();
      nextPickup++;
    }
  }

  return { entries, pickups };
}

export function daysBefore(now: Date, days: number, istHour: number): Date {
  return new Date(startOfIstDay(now) - days * DAY_MS + istHour * 3_600_000);
}
