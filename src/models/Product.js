import mongoose from "mongoose";

const variantSchema = new mongoose.Schema(
  {
    label: { type: String, required: true }, // e.g. "500 ml", "1 L", "250 g"
    unit: { type: String, enum: ["ml", "l", "g", "kg", "pcs"], required: true },
    sku: { type: String, trim: true },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 }, // purano price (discount dekhate)
    stock: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String },
    images: [{ url: String, publicId: String }],
    variants: {
      type: [variantSchema],
      validate: (v) => v.length > 0,
    },

    // ---- Subscription config (muloto dudh er jonno) ----
    isSubscribable: { type: Boolean, default: false },
    subscriptionDiscountPercent: { type: Number, default: 0, min: 0, max: 100 },
    minSubscriptionDays: { type: Number, default: 0 }, // 0 = no minimum

    // ---- Dairy specific ----
    shelfLifeDays: Number,
    storageInfo: String, // "Keep refrigerated"
    nutrition: { type: Map, of: String }, // { fat: "3.5%", protein: "3g" }
    tags: [String],

    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },

    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },

    // Active variant gulor shobcheye kom price. Price sort/filter er jonno (auto calculate hoy)
    minPrice: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

productSchema.pre("save", async function () {
  const prices = this.variants.filter((v) => v.isActive !== false).map((v) => v.price);
  this.minPrice = prices.length ? Math.min(...prices) : 0;
});

productSchema.index({ name: "text", description: "text", tags: "text" });
productSchema.index({ isSubscribable: 1 });

export default mongoose.model("Product", productSchema);