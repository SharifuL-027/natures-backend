import Subscription from "../models/Subscription.js";
import SubscriptionInvoice from "../models/SubscriptionInvoice.js";
import Product from "../models/Product.js";
import DeliveryZone from "../models/DeliveryZone.js";
import ApiError from "../utils/ApiError.js";
import { runsOn } from "../utils/schedule.js";
import {
  addDays,
  formatDateOnly,
  monthKey,
  nextMonthKey,
  parseDateOnly,
  today,
} from "../utils/date.js";
import { assertBeforeCutoff, buildInvoice } from "../services/subscription.service.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const round2 = (n) => Math.round(n * 100) / 100;

const getPaging = (query) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || 10, 1), 50);
  return { page, limit, skip: (page - 1) * limit };
};

// Porer 60 dinr moddhe prothom je din delivery hobe
const nextDeliveryDate = (sub) => {
  if (sub.status === "cancelled") return null;
  const from = addDays(today(), 1) > sub.startDate ? addDays(today(), 1) : sub.startDate;
  for (let i = 0; i < 60; i++) {
    const d = addDays(from, i);
    if (runsOn(sub, d)) return d;
  }
  return null;
};

const withNext = (sub) => ({ ...sub.toObject(), nextDeliveryDate: nextDeliveryDate(sub) });

const findMine = async (req) => {
  const sub = await Subscription.findOne({ _id: req.params.id, user: req.user._id });
  if (!sub) throw new ApiError(404, "Subscription paoa jayni");
  return sub;
};

const loadZone = (sub) => DeliveryZone.findById(sub.deliveryAddress.zone);

// POST /api/subscriptions
export const createSubscription = async (req, res) => {
  const { productId, variantId, quantity, frequency, slot, startDate, endDate, addressId } = req.body;
  const daysOfWeek = frequency === "weekly" || frequency === "custom" ? [...new Set(req.body.daysOfWeek)] : [];

  const start = parseDateOnly(startDate);
  const end = endDate ? parseDateOnly(endDate) : null;
  if (end && end < start) throw new ApiError(400, "End date start date er age hote pare na");

  const product = await Product.findOne({ _id: productId, isActive: true, isSubscribable: true });
  const variant = product?.variants.id(variantId);
  if (!product || !variant || !variant.isActive) {
    throw new ApiError(404, "Ei product subscription e nei ba variant paoa jayni");
  }

  const address = req.user.addresses.id(addressId);
  if (!address) throw new ApiError(400, "Address paoa jayni");

  const zone = await DeliveryZone.findOne({ _id: address.zone, isActive: true });
  if (!zone) throw new ApiError(400, "Ei address e ekhon delivery hoy na");
  if (!zone.slots?.[slot]?.enabled) throw new ApiError(400, `Ei area te ${slot} slot e delivery nai`);

  assertBeforeCutoff(zone, slot, start);

  const unitPrice = round2(variant.price * (1 - (product.subscriptionDiscountPercent || 0) / 100));

  const sub = await Subscription.create({
    user: req.user._id,
    product: product._id,
    variantId: variant._id,
    productName: product.name,
    variantLabel: variant.label,
    unitPrice,
    quantity,
    schedule: { frequency, daysOfWeek, slot },
    startDate: start,
    endDate: end,
    deliveryAddress: {
      fullName: address.fullName,
      phone: address.phone,
      zone: address.zone,
      area: address.area,
      addressLine: address.addressLine,
      landmark: address.landmark,
    },
    status: "pending_payment",
  });

  // Prothom invoice. Start mash e kono delivery na porle (e.g. weekly, mash er shesh din)
  // porer mash er invoice ta prothom invoice hobe.
  let invoice = null;
  let key = monthKey(start);
  for (let i = 0; i < 3 && !invoice; i++) {
    ({ invoice } = await buildInvoice(sub, key));
    key = nextMonthKey(key);
  }
  if (!invoice) {
    await sub.deleteOne();
    throw new ApiError(400, "Ei schedule e kono delivery porchhe na, tarikh/din check korun");
  }

  res.status(201).json({ success: true, subscription: withNext(sub), invoice });
};

// GET /api/subscriptions/my
export const getMySubscriptions = async (req, res) => {
  const subs = await Subscription.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, subscriptions: subs.map(withNext) });
};

// GET /api/subscriptions/:id   (nijer, ba admin)
export const getSubscriptionById = async (req, res) => {
  const sub = await Subscription.findById(req.params.id);
  const allowed = sub && (String(sub.user) === String(req.user._id) || req.user.role === "admin");
  if (!allowed) throw new ApiError(404, "Subscription paoa jayni");

  const invoices = await SubscriptionInvoice.find({ subscription: sub._id }).sort({ billingMonth: -1 });
  res.json({ success: true, subscription: withNext(sub), invoices });
};

// POST /api/subscriptions/:id/pause   { from, to?, reason? }
export const pauseSubscription = async (req, res) => {
  const sub = await findMine(req);
  if (sub.status === "cancelled") throw new ApiError(400, "Ei subscription cancel kora");

  const from = parseDateOnly(req.body.from);
  const to = req.body.to ? parseDateOnly(req.body.to) : undefined;
  if (to && to < from) throw new ApiError(400, "To date from er age hote pare na");

  assertBeforeCutoff(await loadZone(sub), sub.schedule.slot, from);

  sub.pause = { from, to, reason: req.body.reason };
  await sub.save();
  res.json({ success: true, subscription: withNext(sub) });
};

// POST /api/subscriptions/:id/resume
export const resumeSubscription = async (req, res) => {
  const sub = await findMine(req);
  if (!sub.pause?.from) throw new ApiError(400, "Ei subscription pause kora nei");

  sub.pause.from = undefined;
  sub.pause.to = undefined;
  sub.pause.reason = undefined;
  await sub.save();
  res.json({ success: true, subscription: withNext(sub) });
};

// POST /api/subscriptions/:id/skip   { date }
export const skipDate = async (req, res) => {
  const sub = await findMine(req);
  if (sub.status === "cancelled") throw new ApiError(400, "Ei subscription cancel kora");

  const date = parseDateOnly(req.body.date);
  if (!runsOn({ ...sub.toObject(), skipDates: [] }, date)) {
    throw new ApiError(400, "Ei din e ei subscription e kono delivery nei");
  }
  if (sub.skipDates.some((d) => d.getTime() === date.getTime())) {
    throw new ApiError(400, "Ei din already skip kora ache");
  }

  assertBeforeCutoff(await loadZone(sub), sub.schedule.slot, date);

  sub.skipDates.push(date);
  await sub.save();
  res.json({ success: true, subscription: withNext(sub) });
};

// POST /api/subscriptions/:id/unskip   { date }
export const unskipDate = async (req, res) => {
  const sub = await findMine(req);
  const date = parseDateOnly(req.body.date);

  if (!sub.skipDates.some((d) => d.getTime() === date.getTime())) {
    throw new ApiError(400, "Ei din skip kora nei");
  }
  assertBeforeCutoff(await loadZone(sub), sub.schedule.slot, date);

  sub.skipDates = sub.skipDates.filter((d) => d.getTime() !== date.getTime());
  await sub.save();
  res.json({ success: true, subscription: withNext(sub) });
};

// Shared by the customer and the admin cancel
async function cancelSub(sub, reason) {
  if (sub.status === "cancelled") throw new ApiError(400, "Already cancelled");

  sub.status = "cancelled";
  sub.cancelledAt = new Date();
  sub.cancelReason = reason;
  await sub.save();

  // Bills that are not paid yet are cancelled too
  await SubscriptionInvoice.updateMany(
    { subscription: sub._id, status: { $in: ["unpaid", "overdue"] } },
    { $set: { status: "cancelled" } }
  );
}

// POST /api/subscriptions/:id/cancel   { reason? }
// After cancelling, there are no more deliveries from today. Refunds of paid money are handled by the admin by hand.
export const cancelSubscription = async (req, res) => {
  const sub = await findMine(req);
  await cancelSub(sub, req.body?.reason);
  res.json({ success: true, subscription: withNext(sub) });
};

// ---------------- Admin ----------------

// POST /api/subscriptions/admin/:id/cancel   { reason? }
export const adminCancelSubscription = async (req, res) => {
  const sub = await Subscription.findById(req.params.id);
  if (!sub) throw new ApiError(404, "Subscription not found");
  await cancelSub(sub, req.body?.reason || "Cancelled by admin");
  res.json({ success: true, subscription: withNext(sub) });
};

// GET /api/subscriptions/admin/all?status=&q=&page=
export const getAllSubscriptions = async (req, res) => {
  const { page, limit, skip } = getPaging(req.query);
  const { status, q } = req.query;

  const filter = {};
  if (status) filter.status = String(status);
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).trim()), "i");
    filter.$or = [{ "deliveryAddress.fullName": rx }, { "deliveryAddress.phone": rx }, { productName: rx }];
  }

  const [subs, total] = await Promise.all([
    Subscription.find(filter).populate("user", "name phone").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Subscription.countDocuments(filter),
  ]);

  res.json({
    success: true,
    subscriptions: subs.map(withNext),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
};

// GET /api/subscriptions/admin/deliveries?date=2026-12-05&zone=<id>&slot=morning
// date na dile kal. Shudhu jader oi masher bill paid tader list.
export const getDeliveryList = async (req, res) => {
  let date = addDays(today(), 1);
  if (req.query.date) {
    date = parseDateOnly(req.query.date);
    if (!date) throw new ApiError(400, "date YYYY-MM-DD format e din");
  }
  const { zone, slot } = req.query;

  const filter = {
    status: "active",
    startDate: { $lte: date },
    $or: [{ endDate: null }, { endDate: { $gte: date } }],
  };
  if (zone) filter["deliveryAddress.zone"] = String(zone);
  if (slot) filter["schedule.slot"] = String(slot);

  const candidates = (await Subscription.find(filter)).filter((s) => runsOn(s, date));

  const paid = await SubscriptionInvoice.find({
    subscription: { $in: candidates.map((s) => s._id) },
    billingMonth: monthKey(date),
    status: "paid",
  }).select("subscription");
  const paidIds = new Set(paid.map((i) => String(i.subscription)));

  const row = (s) => ({
    subscriptionId: s._id,
    name: s.deliveryAddress.fullName,
    phone: s.deliveryAddress.phone,
    area: s.deliveryAddress.area,
    addressLine: s.deliveryAddress.addressLine,
    landmark: s.deliveryAddress.landmark,
    slot: s.schedule.slot,
    product: s.productName,
    variant: s.variantLabel,
    quantity: s.quantity,
  });

  const deliveries = candidates.filter((s) => paidIds.has(String(s._id))).map(row);
  deliveries.sort((a, b) => (a.area || "").localeCompare(b.area || "") || a.name.localeCompare(b.name));
  const unpaid = candidates.filter((s) => !paidIds.has(String(s._id))).map(row);

  // Koto ta ki pack korte hobe (e.g. Fresh Cow Milk 1 L: 12ta)
  const totals = {};
  for (const d of deliveries) {
    const key = `${d.product} - ${d.variant}`;
    totals[key] = (totals[key] || 0) + d.quantity;
  }

  res.json({
    success: true,
    date: formatDateOnly(date),
    count: deliveries.length,
    totals,
    deliveries,
    unpaid, // bill baki, tai ei din delivery list e nai
  });
};