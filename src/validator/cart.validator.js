import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const MAX_QTY_PER_LINE = 20;

const quantity = z
  .number()
  .int("Quantity purno shonkhya hote hobe")
  .min(1, "Quantity komporkhe 1")
  .max(MAX_QTY_PER_LINE, `Ekta item e maximum ${MAX_QTY_PER_LINE}ta`);

export const addToCartSchema = z.object({
  productId: objectId,
  variantId: objectId,
  quantity: quantity.optional().default(1),
});

export const updateCartItemSchema = z.object({ quantity });