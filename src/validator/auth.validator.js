import { z } from "zod";

const bdPhone = z
  .string()
  .trim()
  .regex(/^01[3-9]\d{8}$/, "Valid Bangladeshi phone number din (01XXXXXXXXX)");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Naam komporkhe 2 okkhor").max(60),
  phone: bdPhone,
  email: z
    .union([z.string().trim().toLowerCase().email("Valid email din"), z.literal("")])
    .optional(),
  password: z.string().min(6, "Password komporkhe 6 okkhor hote hobe").max(72),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Phone ba email din"), // phone ba email
  password: z.string().min(1, "Password din"),
});