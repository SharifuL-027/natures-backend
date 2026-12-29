import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "returned",
];

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(300).optional(),
});

const bdPhone = z
  .string()
  .trim()
  .regex(/^01[3-9]\d{8}$/, "Enter a valid Bangladeshi phone number (01XXXXXXXXX)");

const cartItem = z.object({
  productId: objectId,
  variantId: objectId,
  quantity: z.number().int("Quantity must be a whole number").min(1).max(20, "Maximum 20 per item"),
});

export const previewCartSchema = z.object({
  items: z.array(cartItem).max(30),
});

// Guest checkout and logged-in checkout use the same body.
// Normal orders are delivered only inside the delivery zones, so the customer picks a zone.
export const checkoutSchema = z.object({
  items: z.array(cartItem).min(1, "Your cart is empty").max(30),
  shipping: z.object({
    fullName: z.string().trim().min(2, "Enter your name").max(60),
    phone: bdPhone,
    zoneId: objectId.or(z.literal("")).refine((v) => v !== "", { message: "Select your delivery area" }),
    area: z.string().trim().min(2, "Enter your thana / area").max(80),
    addressLine: z.string().trim().min(5, "Enter your full address").max(200),
    landmark: z.string().trim().max(100).optional(),
  }),
  paymentMethod: z.enum(["cod"]).optional().default("cod"),
  note: z.string().trim().max(300).optional(),
  preferredDeliveryDate: z.coerce.date().optional(),
});

export const trackOrderSchema = z.object({
  orderNumber: z.string().trim().min(5).max(40),
  phone: bdPhone,
});