import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

const variantSchema = z.object({
  // Update er somoy purano variant er _id pathate hobe, noile variantId bodle jabe
  // (cart, order, subscription er reference vengge jabe)
  _id: objectId.optional(),
  label: z.string().trim().min(1, "Variant label din (e.g. 1 L)"),
  unit: z.enum(["ml", "l", "g", "kg", "pcs"]),
  sku: z.string().trim().optional(),
  price: z.number().min(0, "Price 0 ba beshi hote hobe"),
  compareAtPrice: z.number().min(0).optional(),
  stock: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Naam komporkhe 2 okkhor").max(120),
  slug: z.string().trim().min(1).optional(),
  description: z.string().trim().max(5000).optional(),
  images: z
    .array(z.object({ url: z.string().url(), publicId: z.string().optional() }))
    .max(8)
    .optional(),
  variants: z.array(variantSchema).min(1, "Komporkhe 1ta variant dite hobe"),

  isSubscribable: z.boolean().optional(),
  subscriptionDiscountPercent: z.number().min(0).max(100).optional(),
  minSubscriptionDays: z.number().int().min(0).optional(),

  shelfLifeDays: z.number().int().min(0).optional(),
  storageInfo: z.string().trim().max(300).optional(),
  nutrition: z.record(z.string(), z.string()).optional(),
  tags: z.array(z.string().trim().min(1)).max(20).optional(),

  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const updateProductSchema = createProductSchema.partial();