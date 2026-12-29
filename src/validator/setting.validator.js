import { z } from "zod";

export const updateShippingSchema = z.object({
  insideDhakaCharge: z.number().min(0),
  outsideDhakaCharge: z.number().min(0),
  freeDeliveryAbove: z.number().min(0), // 0 = never free
});