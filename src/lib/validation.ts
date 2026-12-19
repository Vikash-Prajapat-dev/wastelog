import { z } from "zod";

import { SHIFTS } from "./totals";

export const ROLES = ["ADMIN", "OFFICER", "WARD", "COLLECTOR"] as const;
export const WARD_KINDS = ["WARD", "OT", "LAB", "LAUNDRY", "KITCHEN", "OTHER"] as const;

/** Indian mobile number; spaces, hyphens and a leading +91 or 0 are accepted. */
export function normalisePhone(value: string): string {
  const digits = value.replace(/[\s-]/g, "");
  return digits.replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, "");
}

export const phoneSchema = z
  .string()
  .transform(normalisePhone)
  .pipe(z.string().regex(/^[6-9]\d{9}$/));

// bcrypt ignores everything past 72 bytes, so longer passwords are refused.
export const passwordSchema = z
  .string()
  .min(8)
  .refine((value) => new TextEncoder().encode(value).length <= 72);

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

const isoDate = z
  .union([z.iso.date(), z.literal("")])
  .nullish()
  .transform((value) => (value ? new Date(`${value}T00:00:00Z`) : null));

const beds = z.coerce.number().int().min(0).max(100_000);

// Whole grams. Strings must be digits, so an empty box never turns into zero.
const grams = z
  .union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
  .pipe(z.number().int().max(500_000));

const bags = z.coerce.number().int().max(100);
const day = z.iso.date();

export const entryCreateSchema = z.object({
  wardId: optionalText(50),
  categoryId: text(50),
  grams: grams.pipe(z.number().min(1)),
  bags: bags.min(1),
});

export const correctionSchema = z.object({
  categoryId: text(50),
  grams: grams.pipe(z.number().min(0)),
  bags: bags.min(0),
  reason: text(300),
});

export const signOffSchema = z.object({
  wardId: optionalText(50),
  date: day,
  shift: z.enum(SHIFTS),
});

// A box left empty means "not weighed", which differs from a weighed zero.
const storedGrams = z
  .union([z.literal(""), grams.pipe(z.number().min(0))])
  .optional()
  .transform((value) => (value === "" ? undefined : value));

export const storageSchema = z
  .object({ date: day, YELLOW: storedGrams, RED: storedGrams, WHITE: storedGrams, BLUE: storedGrams })
  .refine((value) => [value.YELLOW, value.RED, value.WHITE, value.BLUE].some((g) => g !== undefined), {
    path: ["YELLOW"],
    message: "Enter at least one weight",
  });

export const setupSchema = z.object({
  hospitalName: text(200),
  address: text(500),
  beds,
  adminName: text(100),
  phone: phoneSchema,
  password: passwordSchema,
});

export const hospitalSchema = z.object({
  name: text(200),
  address: text(500),
  beds,
  authorisationNo: optionalText(100),
  authValidTo: isoDate,
  cbwtfName: optionalText(200),
  cbwtfContact: optionalText(200),
  storageLimitHours: z.coerce.number().int().min(1).max(720),
  retentionYears: z.coerce.number().int().min(1).max(100),
});

export const wardCreateSchema = z.object({ name: text(100), kind: z.enum(WARD_KINDS) });
export const wardUpdateSchema = wardCreateSchema.extend({ active: z.boolean() });

export const categoryUpdateSchema = z.object({
  labelEn: text(60),
  labelHi: text(60),
  colour: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  active: z.boolean(),
});

const userFields = {
  name: text(100),
  phone: phoneSchema,
  role: z.enum(ROLES),
  wardId: optionalText(50),
};

const wardRule = (user: { role: string; wardId: string | null }) =>
  user.role !== "WARD" || user.wardId !== null;
const wardRuleError = { path: ["wardId"], message: "Ward staff need a ward" };

export const userCreateSchema = z
  .object({ ...userFields, password: passwordSchema })
  .refine(wardRule, wardRuleError);

export const userUpdateSchema = z
  .object({
    ...userFields,
    active: z.boolean(),
    password: z
      .union([passwordSchema, z.literal("")])
      .optional()
      .transform((value) => value || undefined),
  })
  .refine(wardRule, wardRuleError);
