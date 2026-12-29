import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // Kon product + variant
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },

    // Snapshot (price lock)
    productName: { type: String, required: true },
    variantLabel: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 }, // discount er por price per unit
    quantity: { type: Number, required: true, min: 1, default: 1 },

    // Schedule
    schedule: {
      frequency: {
        type: String,
        enum: ["daily", "alternate", "weekly", "custom"],
        required: true,
      },
      // 0 = Sunday ... 6 = Saturday. weekly/custom hole use hobe
      daysOfWeek: {
        type: [{ type: Number, min: 0, max: 6 }],
        default: [],
      },
      slot: { type: String, enum: ["mid_day", "evening"], default: "mid_day" },
    },

    startDate: { type: Date, required: true },
    endDate: { type: Date, default: null }, // null = until cancelled

    // Delivery address snapshot
    deliveryAddress: {
      fullName: String,
      phone: String,
      zone: { type: mongoose.Schema.Types.ObjectId, ref: "DeliveryZone", required: true },
      area: String,
      addressLine: String,
      landmark: String,
    },

    /**
     * Payment: sobsomoy monthly, masher shurute advance.
     * Prottek mash er jonno ekta SubscriptionInvoice thake.
     * Oi mash er invoice paid na hole oi mash e delivery hobe na.
     */
    status: {
      type: String,
      enum: [
        "pending_payment", // notun subscription, prothom invoice ekhono paid hoyni
        "active",
        "paused",
        "cancelled",
        "expired",
      ],
      default: "pending_payment",
    },

    // Mash er majhe skip/cancel hole, paid taka eta e jomby, porer invoice e katbe
    carryCredit: { type: Number, default: 0, min: 0 },

    // Vacation pause
    pause: {
      from: Date,
      to: Date,
      reason: String,
    },
    // Individual din skip (e.g. kono ekdin lagbe na)
    skipDates: [Date],

    lastInvoicedMonth: { type: String }, // "2026-12" — cron duplicate invoice rukhte
    lastDeliveredAt: Date,
    totalDelivered: { type: Number, default: 0 },

    cancelledAt: Date,
    cancelReason: String,
  },
  { timestamps: true }
);

subscriptionSchema.index({ user: 1, status: 1 });
subscriptionSchema.index({ status: 1, lastInvoicedMonth: 1 });
subscriptionSchema.index({ "deliveryAddress.zone": 1, status: 1 });

/**
 * Ekta nirdisto date e ei subscription er delivery hobe kina.
 * (Payment check alada: oi masher invoice paid kina service e check korte hobe.)
 * `date` hocche Asia/Dhaka er local date (00:00).
 */
subscriptionSchema.methods.isDeliveryDay = function (date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);

  const start = new Date(this.startDate);
  start.setHours(0, 0, 0, 0);
  if (d < start) return false;
  if (this.endDate && d > this.endDate) return false;
  if (this.status !== "active" && this.status !== "paused") return false;

  // pause range
  if (this.pause?.from && this.pause?.to) {
    const pf = new Date(this.pause.from).setHours(0, 0, 0, 0);
    const pt = new Date(this.pause.to).setHours(0, 0, 0, 0);
    if (d.getTime() >= pf && d.getTime() <= pt) return false;
  }
  // skipped dates
  if (this.skipDates.some((s) => new Date(s).setHours(0, 0, 0, 0) === d.getTime())) return false;

  const { frequency, daysOfWeek } = this.schedule;
  if (frequency === "daily") return true;
  if (frequency === "alternate") {
    const diffDays = Math.round((d - start) / 86400000);
    return diffDays % 2 === 0;
  }
  // weekly / custom
  return daysOfWeek.includes(d.getDay());
};

export default mongoose.model("Subscription", subscriptionSchema);