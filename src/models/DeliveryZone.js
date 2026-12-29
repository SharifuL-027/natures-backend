import mongoose from "mongoose";

const deliveryZoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true }, // e.g. "Dhanmondi"
    city: { type: String, default: "Dhaka" },
    areas: [String], // zone er vitorer sub-area / mohalla

    deliveryCharge: { type: Number, default: 0 }, // normal order
    freeDeliveryAbove: { type: Number, default: 0 }, // 0 = nai
    subscriptionDeliveryCharge: { type: Number, default: 0 }, // per delivery, 0 = free

    // Subscription slot config
    slots: {
      mid_day: {
        enabled: { type: Boolean, default: true },
        window: { type: String, default: "12:00 PM - 2:00 PM" },
        cutoffTime: { type: String, default: "22:00" }, // ager raat 10pm er por change kora jabe na
      },
      evening: {
        enabled: { type: Boolean, default: false },
        window: { type: String, default: "5:00 PM - 7:00 PM" },
        cutoffTime: { type: String, default: "14:00" },
      },
    },

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model("DeliveryZone", deliveryZoneSchema);