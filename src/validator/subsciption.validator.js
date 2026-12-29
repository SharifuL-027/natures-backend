import { z } from "zod";
import { parseDateOnly } from "../utils/date.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

// "2026-12-05"
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Tarikh YYYY-MM-DD format e din")
  .refine((s) => parseDateOnly(s) !== null, "Valid tarikh din");

export const createSubscriptionSchema = z
  .object({
    productId: objectId,
    variantId: objectId,
    quantity: z.number().int().min(1).max(20).optional().default(1),
    frequency: z.enum(["daily", "alternate", "weekly", "custom"]),
    // 0 = Sunday ... 6 = Saturday
    daysOfWeek: z.array(z.number().int().min(0).max(6)).max(7).optional().default([]),
    slot: z.enum(["mid_day", "evening"]).optional().default("mid_day"),
    startDate: dateOnly,
    endDate: dateOnly.optional(),
    addressId: objectId,
  })
  .refine((d) => d.frequency !== "weekly" || new Set(d.daysOfWeek).size === 1, {
    message: "Weekly hole ekta din select korun",
    path: ["daysOfWeek"],
  })
  .refine((d) => d.frequency !== "custom" || d.daysOfWeek.length >= 1, {
    message: "Komporkhe ekta din select korun",
    path: ["daysOfWeek"],
  });

export const pauseSchema = z.object({
  from: dateOnly,
  to: dateOnly.optional(), // na dile resume korar age porjonto
  reason: z.string().trim().max(200).optional(),
});

export const skipSchema = z.object({ date: dateOnly });

export const markPaidSchema = z.object({
  method: z.enum(["cash", "bkash", "nagad", "manual"]),
  transactionId: z.string().trim().max(60).optional(),
});

export const generateInvoicesSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month YYYY-MM format e din (e.g. 2026-12)")
    .optional(),
});