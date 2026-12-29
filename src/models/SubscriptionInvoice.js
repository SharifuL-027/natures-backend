import mongoose from "mongoose";

/**
 * Subscription er monthly bill. Ek subscription er ek mash e ekta.
 * Total = oi mash e koyta delivery hobe x quantity x unitPrice + delivery charge.
 * Paid na hole oi mash e delivery list e naam ashbe na.
 */
const subscriptionInvoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true }, // INV-202612-K3X9Q
    subscription: { type: mongoose.Schema.Types.ObjectId, ref: "Subscription", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    billingMonth: { type: String, required: true }, // "2026-12"
    periodStart: { type: Date, required: true }, // prothom mash e startDate theke
    periodEnd: { type: Date, required: true },

    // Snapshot
    productName: String,
    variantLabel: String,
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true },

    deliveryCount: { type: Number, required: true, min: 1 },
    itemsTotal: { type: Number, required: true },
    deliveryCharge: { type: Number, default: 0 },
    total: { type: Number, required: true, min: 0 },

    status: { type: String, enum: ["unpaid", "paid", "overdue", "cancelled"], default: "unpaid" },
    dueDate: { type: Date, required: true },

    payment: {
      method: { type: String, enum: ["cash", "bkash", "nagad", "manual"] },
      transactionId: String,
      paidAt: Date,
      receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    },
  },
  { timestamps: true }
);

subscriptionInvoiceSchema.index({ subscription: 1, billingMonth: 1 }, { unique: true });
subscriptionInvoiceSchema.index({ user: 1, createdAt: -1 });
subscriptionInvoiceSchema.index({ status: 1, dueDate: 1 });
subscriptionInvoiceSchema.index({ billingMonth: 1, status: 1 });

export default mongoose.model("SubscriptionInvoice", subscriptionInvoiceSchema);