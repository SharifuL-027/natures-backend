import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    // Snapshot: pore product change holeo order thik thakbe
    name: { type: String, required: true },
    variantLabel: { type: String, required: true },
    image: String,
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: String,
    phone: String,
    district: String, // normal orders are delivered all over Bangladesh
    zone: { type: mongoose.Schema.Types.ObjectId, ref: "DeliveryZone" }, // old orders only
    area: String, // thana / area
    addressLine: String,
    landmark: String,
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true, required: true }, // e.g. DF-20261124-0001
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // empty for guest orders
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    shippingAddress: { type: shippingAddressSchema, required: true },

    subtotal: { type: Number, required: true },
    deliveryCharge: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    total: { type: Number, required: true },

    payment: {
      method: { type: String, enum: ["cod", "bkash", "nagad", "card"], required: true },
      status: { type: String, enum: ["pending", "paid", "failed", "refunded"], default: "pending" },
      transactionId: String,
      paidAt: Date,
    },

    status: {
      type: String,
      enum: ["pending", "confirmed", "processing", "out_for_delivery", "delivered", "cancelled", "returned"],
      default: "pending",
    },
    statusHistory: [
      {
        status: String,
        note: String,
        at: { type: Date, default: Date.now },
        by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      },
    ],

    preferredDeliveryDate: Date,
    note: String,
    deliveredAt: Date,
    cancelledAt: Date,
    cancelReason: String,
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model("Order", orderSchema);