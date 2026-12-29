import mongoose from "mongoose";

/**
 * Shop-wide settings. There is only ONE document (key: "main").
 * Normal orders are delivered all over Bangladesh with these charges.
 * Subscriptions are different: they use DeliveryZone (zone by zone).
 */
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, default: "main", unique: true },
    shipping: {
      insideDhakaCharge: { type: Number, default: 60, min: 0 },
      outsideDhakaCharge: { type: Number, default: 120, min: 0 },
      freeDeliveryAbove: { type: Number, default: 0, min: 0 }, // 0 = never free
    },
  },
  { timestamps: true }
);

export default mongoose.model("Setting", settingSchema);