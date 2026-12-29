import { z } from "zod";

export const setUserActiveSchema = z.object({
  isActive: z.boolean(),
});