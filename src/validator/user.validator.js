import { z } from "zod";

const bdPhone = z
  .string()
  .trim()
  .regex(/^01[3-9]\d{8}$/, "Valid Bangladeshi phone number din (01XXXXXXXXX)");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Naam komporkhe 2 okkhor").max(60).optional(),
  email: z
    .union([z.string().trim().toLowerCase().email("Valid email din"), z.literal("")])
    .optional(), // "" pathale email muche jabe
  avatar: z.string().url("Valid image URL din").optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Ager password din"),
  newPassword: z.string().min(6, "Notun password komporkhe 6 okkhor").max(72),
});

export const createAddressSchema = z.object({
  label: z.enum(["home", "office", "other"]).optional(),
  fullName: z.string().trim().min(2, "Naam din").max(60),
  phone: bdPhone,
  zone: objectId,
  area: z.string().trim().max(80).optional(),
  addressLine: z.string().trim().min(5, "Puro address likhun").max(250),
  landmark: z.string().trim().max(120).optional(),
  isDefault: z.boolean().optional(),
});

export const updateAddressSchema = createAddressSchema.partial();