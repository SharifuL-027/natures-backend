import { z } from "zod";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time HH:mm format e din (e.g. 22:00)");

const slotSchema = z.object({
  enabled: z.boolean().optional(),
  window: z.string().trim().min(1).optional(), // "12:00 PM - 2:00 PM"
  cutoffTime: time.optional(), // eta er por change/skip kora jabe na
});

export const createZoneSchema = z.object({
  name: z.string().trim().min(2, "Zone er naam din").max(60),
  city: z.string().trim().min(1).optional(),
  areas: z.array(z.string().trim().min(1)).max(100).optional(),

  deliveryCharge: z.number().min(0).optional(),
  freeDeliveryAbove: z.number().min(0).optional(),
  subscriptionDeliveryCharge: z.number().min(0).optional(),

  slots: z
    .object({
      mid_day: slotSchema.optional(),
      evening: slotSchema.optional(),
    })
    .optional(),

  isActive: z.boolean().optional(),
});

export const updateZoneSchema = createZoneSchema.partial();