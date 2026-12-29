import Order from "../models/Order.js";
import ApiError from "../utils/ApiError.js";
import { buildViewFromItems } from "../services/cart.service.js";
import DeliveryZone from "../models/DeliveryZone.js";
import {
  reserveStock,
  restoreStock,
  generateOrderNumber,
  STATUS_FLOW,
  CUSTOMER_CANCELLABLE,
} from "../services/order.service.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getPaging = (query) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || 10, 1), 50);
  return { page, limit, skip: (page - 1) * limit };
};


/**
 * Creates the order: reserves stock, saves it, and puts the stock back if saving fails.
 * deliveryCharge is decided by the caller (see calcDeliveryCharge).
 * lines: available cart lines (see buildCartView). Prices always come from the database.
 */
async function placeOrder({ lines, deliveryCharge, shipping, userId, paymentMethod, note, preferredDeliveryDate }) {
  const items = lines.map((l) => ({
    product: l.productId,
    variantId: l.variantId,
    name: l.name,
    variantLabel: l.variantLabel,
    image: l.image || undefined,
    price: l.price,
    quantity: l.quantity,
    lineTotal: l.lineTotal,
  }));

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const total = subtotal + deliveryCharge;

  // Reserve stock first, then create the order. If creating fails, the stock goes back.
  await reserveStock(items).catch((err) => {
    if (err.isStockError) throw new ApiError(409, err.message);
    throw err;
  });

  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await Order.create({
          orderNumber: generateOrderNumber(),
          ...(userId && { user: userId }),
          items,
          shippingAddress: shipping,
          subtotal,
          deliveryCharge,
          discount: 0,
          total,
          payment: { method: paymentMethod, status: "pending" },
          status: "pending",
          statusHistory: [{ status: "pending", note: userId ? "Order placed" : "Order placed (guest)", by: userId }],
          preferredDeliveryDate,
          note,
        });
      } catch (err) {
        // Duplicate order number: try again with a new one
        if (err.code === 11000 && err.keyPattern?.orderNumber && attempt < 2) continue;
        throw err;
      }
    }
  } catch (err) {
    await restoreStock(items);
    throw err;
  }
}

const assertNotPast = (date) => {
  if (!date) return;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date < today) throw new ApiError(400, "The delivery date cannot be in the past");
};

// POST /api/orders/checkout   { items:[{productId, variantId, quantity}], shipping, note, preferredDeliveryDate }
// Works without login. If a valid login cookie is present, the order is linked to that account.
export const checkout = async (req, res) => {
  const { shipping, paymentMethod, note, preferredDeliveryDate } = req.body;

  // Merge duplicate lines of the same variant
  const merged = new Map();
  for (const i of req.body.items) {
    const key = `${i.productId}:${i.variantId}`;
    const prev = merged.get(key);
    merged.set(key, prev ? { ...prev, quantity: prev.quantity + i.quantity } : i);
  }
  const items = [...merged.values()];
  if (items.some((i) => i.quantity > 20)) throw new ApiError(400, "Maximum 20 per item");

  const view = await buildViewFromItems(items);
  if (view.hasIssues) {
    throw new ApiError(
      400,
      "Some items in your cart cannot be ordered",
      view.lines.filter((l) => !l.available).map((l) => ({ field: l.name, message: l.issue }))
    );
  }

  assertNotPast(preferredDeliveryDate);

  // Normal products are delivered only inside the active delivery zones.
  // The zone decides the delivery charge (the client price is never trusted).
  const zone = await DeliveryZone.findOne({ _id: shipping.zoneId, isActive: true });
  if (!zone) throw new ApiError(400, "Sorry, we do not deliver to this area yet");

  // If the zone has a list of areas, the customer must pick one of them
  let area = shipping.area.trim();
  if (zone.areas?.length) {
    const match = zone.areas.find((a) => a.toLowerCase() === area.toLowerCase());
    if (!match) throw new ApiError(400, "Please select a valid area for this delivery zone");
    area = match;
  }

  const free = zone.freeDeliveryAbove > 0 && view.subtotal >= zone.freeDeliveryAbove;
  const deliveryCharge = free ? 0 : zone.deliveryCharge || 0;

  const order = await placeOrder({
    lines: view.lines,
    deliveryCharge,
    shipping: {
      fullName: shipping.fullName,
      phone: shipping.phone,
      district: zone.city || "Dhaka",
      area,
      addressLine: shipping.addressLine,
      landmark: shipping.landmark,
    },
    userId: req.user?._id,
    paymentMethod,
    note,
    preferredDeliveryDate,
  });

  res.status(201).json({ success: true, order: publicOrder(order) });
};

// What a guest may see about an order (no internal ids or history authors)
const publicOrder = (o) => ({
  orderNumber: o.orderNumber,
  status: o.status,
  createdAt: o.createdAt,
  items: o.items.map((i) => ({
    name: i.name,
    variantLabel: i.variantLabel,
    image: i.image,
    price: i.price,
    quantity: i.quantity,
    lineTotal: i.lineTotal,
  })),
  subtotal: o.subtotal,
  deliveryCharge: o.deliveryCharge,
  total: o.total,
  payment: { method: o.payment.method, status: o.payment.status },
  shippingAddress: {
    fullName: o.shippingAddress.fullName,
    phone: o.shippingAddress.phone,
    district: o.shippingAddress.district,
    area: o.shippingAddress.area,
    addressLine: o.shippingAddress.addressLine,
  },
  statusHistory: o.statusHistory.map((h) => ({ status: h.status, at: h.at })),
});

// POST /api/orders/track   { orderNumber, phone }
// Guests have no account, so order number + the phone used at checkout is the "password".
export const trackOrder = async (req, res) => {
  const order = await Order.findOne({
    orderNumber: req.body.orderNumber.toUpperCase(),
    "shippingAddress.phone": req.body.phone,
  });
  if (!order) throw new ApiError(404, "No order found with this order number and phone");
  res.json({ success: true, order: publicOrder(order) });
};

// GET /api/orders/my?page=1&status=pending
export const getMyOrders = async (req, res) => {
  const { page, limit, skip } = getPaging(req.query);
  const filter = { user: req.user._id };
  if (req.query.status) filter.status = String(req.query.status);

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    orders,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
};

// GET /api/orders/:id   (nijer order, ba admin)
export const getOrderById = async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate("user", "name phone email");
  if (!order) throw new ApiError(404, "Order paoa jayni");

  const isOwner = order.user && String(order.user._id) === String(req.user._id);
  if (!isOwner && req.user.role !== "admin") throw new ApiError(404, "Order paoa jayni");

  res.json({ success: true, order });
};

// PATCH /api/orders/:id/cancel   { reason? }
export const cancelMyOrder = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new ApiError(404, "Order paoa jayni");

  if (!CUSTOMER_CANCELLABLE.includes(order.status)) {
    throw new ApiError(400, "Ei order ekhon ar cancel kora jabe na. Amader sathe jogajog korun");
  }

  await applyStatus(order, "cancelled", req.body?.reason, req.user._id);
  res.json({ success: true, order });
};

// ---------------- Admin ----------------

// GET /api/orders/admin/all?status=&q=&page=
export const getAllOrders = async (req, res) => {
  const { page, limit, skip } = getPaging(req.query);
  const { status, q } = req.query;

  const filter = {};
  if (status) filter.status = String(status);
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).trim()), "i");
    filter.$or = [{ orderNumber: rx }, { "shippingAddress.phone": rx }, { "shippingAddress.fullName": rx }];
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate("user", "name phone")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    orders,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
};

// PATCH /api/orders/admin/:id/status   { status, note?, deliveryBoy? }
export const updateOrderStatus = async (req, res) => {
  const { status, note } = req.body;

  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, "Order paoa jayni");

  if (!STATUS_FLOW[order.status].includes(status)) {
    throw new ApiError(400, `"${order.status}" theke "${status}" e jawa jabe na`);
  }

  await applyStatus(order, status, note, req.user._id);
  res.json({ success: true, order });
};

/**
 * Status bodlay, history likhe, ar proyojone stock/payment thik kore.
 * Customer cancel ar admin update duitei eta use kore.
 */
async function applyStatus(order, status, note, byUserId) {
  if (status === "cancelled") {
    await restoreStock(order.items);
    order.cancelledAt = new Date();
    order.cancelReason = note;
  }

  if (status === "delivered") {
    order.deliveredAt = new Date();
    // COD: delivery te taka pawa jay
    if (order.payment.method === "cod") {
      order.payment.status = "paid";
      order.payment.paidAt = new Date();
    }
  }

  order.status = status;
  order.statusHistory.push({ status, note, by: byUserId });
  await order.save();
}