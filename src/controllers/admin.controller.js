import User from "../models/User.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Subscription from "../models/Subscription.js";
import SubscriptionInvoice from "../models/SubscriptionInvoice.js";
import ApiError from "../utils/ApiError.js";
import { today, formatDateOnly, monthKey, nextMonthKey } from "../utils/date.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Asia/Dhaka midnight as a real instant (Bangladesh has no daylight saving: always +06:00)
const dhakaMidnight = (dateStr) => new Date(`${dateStr}T00:00:00+06:00`);

const LOW_STOCK_LIMIT = 5;

// GET /api/admin/dashboard
// Numbers for the admin home page. Everything is computed on demand.
export const getDashboard = async (req, res) => {
  const todayStr = formatDateOnly(today());
  const month = monthKey(today());
  const startToday = dhakaMidnight(todayStr);
  const startMonth = dhakaMidnight(`${month}-01`);
  const startNextMonth = dhakaMidnight(`${nextMonthKey(month)}-01`);

  const [
    ordersToday,
    ordersByStatus,
    deliveredThisMonth,
    activeSubs,
    pendingSubs,
    openInvoices,
    paidInvoicesThisMonth,
    customers,
    lowStock,
  ] = await Promise.all([
    Order.countDocuments({ createdAt: { $gte: startToday } }),
    Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { status: "delivered", deliveredAt: { $gte: startMonth, $lt: startNextMonth } } },
      { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } },
    ]),
    Subscription.countDocuments({ status: "active" }),
    Subscription.countDocuments({ status: "pending_payment" }),
    SubscriptionInvoice.aggregate([
      { $match: { status: { $in: ["unpaid", "overdue"] } } },
      { $group: { _id: "$status", count: { $sum: 1 }, total: { $sum: "$total" } } },
    ]),
    SubscriptionInvoice.aggregate([
      { $match: { status: "paid", "payment.paidAt": { $gte: startMonth, $lt: startNextMonth } } },
      { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } },
    ]),
    User.countDocuments({ role: "customer" }),
    Product.aggregate([
      { $match: { isActive: true } },
      { $unwind: "$variants" },
      { $match: { "variants.isActive": true, "variants.stock": { $lte: LOW_STOCK_LIMIT } } },
      { $sort: { "variants.stock": 1 } },
      { $limit: 10 },
      {
        $project: {
          _id: 0,
          productId: "$_id",
          name: 1,
          variantLabel: "$variants.label",
          stock: "$variants.stock",
        },
      },
    ]),
  ]);

  const statusCounts = Object.fromEntries(ordersByStatus.map((s) => [s._id, s.count]));
  const invoice = (status) => openInvoices.find((i) => i._id === status) || { count: 0, total: 0 };

  res.json({
    success: true,
    month,
    orders: {
      today: ordersToday,
      pending: statusCounts.pending || 0,
      inProgress: (statusCounts.confirmed || 0) + (statusCounts.processing || 0) + (statusCounts.out_for_delivery || 0),
      byStatus: statusCounts,
    },
    revenue: {
      // Delivered orders (COD money received) + subscription bills marked paid, this month
      orders: deliveredThisMonth[0]?.total || 0,
      subscriptions: paidInvoicesThisMonth[0]?.total || 0,
      total: (deliveredThisMonth[0]?.total || 0) + (paidInvoicesThisMonth[0]?.total || 0),
    },
    subscriptions: { active: activeSubs, pendingPayment: pendingSubs },
    invoices: {
      unpaid: invoice("unpaid"),
      overdue: invoice("overdue"),
    },
    customers,
    lowStock: { limit: LOW_STOCK_LIMIT, items: lowStock },
  });
};

// GET /api/admin/users?q=&role=&page=&limit=
export const getUsers = async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 15, 1), 50);

  const filter = {};
  if (req.query.role === "customer" || req.query.role === "admin") filter.role = req.query.role;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q).trim()), "i");
    filter.$or = [{ name: rx }, { phone: rx }, { email: rx }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("name phone email role isActive createdAt lastLoginAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  // Orders per user on this page
  const counts = await Order.aggregate([
    { $match: { user: { $in: users.map((u) => u._id) } } },
    { $group: { _id: "$user", orders: { $sum: 1 } } },
  ]);
  const orderCount = new Map(counts.map((c) => [String(c._id), c.orders]));

  res.json({
    success: true,
    users: users.map((u) => ({ ...u, orderCount: orderCount.get(String(u._id)) || 0 })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
};

// PATCH /api/admin/users/:id/active   { isActive }
// An inactive customer cannot log in. Admins cannot switch off themselves or other admins here.
export const setUserActive = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, "User not found");
  if (user.role === "admin") throw new ApiError(400, "Admin accounts cannot be changed here");

  user.isActive = req.body.isActive;
  await user.save();

  res.json({
    success: true,
    user: { _id: user._id, name: user.name, phone: user.phone, isActive: user.isActive },
  });
};