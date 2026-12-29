import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import ApiError from "../utils/ApiError.js";
import { buildCartView, buildViewFromItems } from "../services/cart.service.js";
import { MAX_QTY_PER_LINE } from "../validator/cart.validator.js";

const loadCartView = async (userId) => {
  const cart = await Cart.findOne({ user: userId }).populate(
    "items.product",
    "name slug images variants isActive"
  );
  return buildCartView(cart);
};

// GET /api/cart
export const getCart = async (req, res) => {
  res.json({ success: true, cart: await loadCartView(req.user._id) });
};

// POST /api/cart/items   { productId, variantId, quantity }
export const addItem = async (req, res) => {
  const { productId, variantId, quantity } = req.body;

  const product = await Product.findOne({ _id: productId, isActive: true }).select("variants");
  const variant = product?.variants.id(variantId);
  if (!product || !variant || !variant.isActive) throw new ApiError(404, "Product ba variant paoa jayni");

  // Cart e thaka quantity + notun quantity, stock ar limit er moddhe thakte hobe
  const cart = (await Cart.findOne({ user: req.user._id })) || new Cart({ user: req.user._id, items: [] });
  const existing = cart.items.find(
    (i) => String(i.product) === String(productId) && String(i.variantId) === String(variantId)
  );

  const newQty = (existing?.quantity || 0) + quantity;
  if (newQty > MAX_QTY_PER_LINE) throw new ApiError(400, `Ekta item e maximum ${MAX_QTY_PER_LINE}ta newa jay`);
  if (newQty > variant.stock) {
    throw new ApiError(400, variant.stock > 0 ? `Stock e shudhu ${variant.stock}ta ache` : "Stock shesh");
  }

  if (existing) existing.quantity = newQty;
  else cart.items.push({ product: productId, variantId, quantity });

  await cart.save();
  res.status(201).json({ success: true, cart: await loadCartView(req.user._id) });
};

// PUT /api/cart/items/:itemId   { quantity }
export const updateItem = async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });
  const item = cart?.items.id(req.params.itemId);
  if (!item) throw new ApiError(404, "Cart e ei item nei");

  const product = await Product.findById(item.product).select("variants");
  const variant = product?.variants.id(item.variantId);
  if (!variant || !variant.isActive) throw new ApiError(400, "Ei product ar available nei, cart theke shoriye din");
  if (req.body.quantity > variant.stock) {
    throw new ApiError(400, variant.stock > 0 ? `Stock e shudhu ${variant.stock}ta ache` : "Stock shesh");
  }

  item.quantity = req.body.quantity;
  await cart.save();
  res.json({ success: true, cart: await loadCartView(req.user._id) });
};

// DELETE /api/cart/items/:itemId
export const removeItem = async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart?.items.id(req.params.itemId)) throw new ApiError(404, "Cart e ei item nei");

  cart.items.pull({ _id: req.params.itemId });
  await cart.save();
  res.json({ success: true, cart: await loadCartView(req.user._id) });
};

// DELETE /api/cart
export const clearCart = async (req, res) => {
  await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
  res.json({ success: true, cart: await loadCartView(req.user._id) });
};

// POST /api/cart/preview   { items: [{ productId, variantId, quantity }] }   (no login needed)
export const previewCart = async (req, res) => {
  res.json({ success: true, cart: await buildViewFromItems(req.body.items) });
};