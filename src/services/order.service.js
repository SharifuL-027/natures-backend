import Product from "../models/Product.js";

/**
 * Stock atomically komay. Ekta item e stock na thakle ager gulo ferot diye error dey.
 * (Transaction use kori ni, jate local standalone MongoDB te o kaj kore.)
 */
export const reserveStock = async (items) => {
  const reserved = [];
  try {
    for (const item of items) {
      const result = await Product.updateOne(
        {
          _id: item.product,
          variants: {
            $elemMatch: { _id: item.variantId, isActive: true, stock: { $gte: item.quantity } },
          },
        },
        { $inc: { "variants.$.stock": -item.quantity } }
      );
      if (result.modifiedCount !== 1) {
        const err = new Error(`"${item.name} (${item.variantLabel})" er stock ekhon ar nei`);
        err.isStockError = true;
        throw err;
      }
      reserved.push(item);
    }
  } catch (err) {
    await restoreStock(reserved);
    throw err;
  }
};

export const restoreStock = async (items) => {
  for (const item of items) {
    await Product.updateOne(
      { _id: item.product, "variants._id": item.variantId },
      { $inc: { "variants.$.stock": item.quantity } }
    );
  }
};

// "NS-20261124-7K2QX". Date Asia/Dhaka onujayi.
export const generateOrderNumber = () => {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" })
    .format(new Date())
    .replaceAll("-", "");
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase().padEnd(5, "0");
  return `NS-${date}-${rand}`;
};

// Admin kon status theke kon status e jete pare
export const STATUS_FLOW = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

// Customer nijer order shudhu ei status gulo te cancel korte parbe
export const CUSTOMER_CANCELLABLE = ["pending", "confirmed"];