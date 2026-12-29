import SubscriptionInvoice from "../models/SubscriptionInvoice.js";
import Subscription from "../models/Subscription.js";
import ApiError from "../utils/ApiError.js";
import { monthKey, nextMonthKey, today } from "../utils/date.js";
import { generateInvoicesForMonth } from "../services/subscription.service.js";

const getPaging = (query) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || 10, 1), 50);
  return { page, limit, skip: (page - 1) * limit };
};

const paginate = (page, limit, total) => ({ page, limit, total, pages: Math.ceil(total / limit) });

// GET /api/invoices/my?status=unpaid&page=1
export const getMyInvoices = async (req, res) => {
  const { page, limit, skip } = getPaging(req.query);
  const filter = { user: req.user._id };
  if (req.query.status) filter.status = String(req.query.status);

  const [invoices, total] = await Promise.all([
    SubscriptionInvoice.find(filter).sort({ billingMonth: -1, createdAt: -1 }).skip(skip).limit(limit),
    SubscriptionInvoice.countDocuments(filter),
  ]);
  res.json({ success: true, invoices, pagination: paginate(page, limit, total) });
};

// GET /api/invoices/:id   (nijer, ba admin)
export const getInvoiceById = async (req, res) => {
  const invoice = await SubscriptionInvoice.findById(req.params.id);
  const allowed = invoice && (String(invoice.user) === String(req.user._id) || req.user.role === "admin");
  if (!allowed) throw new ApiError(404, "Invoice paoa jayni");
  res.json({ success: true, invoice });
};

// ---------------- Admin ----------------

// GET /api/invoices/admin/all?status=unpaid&month=2026-12&page=1
export const getAllInvoices = async (req, res) => {
  const { page, limit, skip } = getPaging(req.query);
  const filter = {};
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.month) filter.billingMonth = String(req.query.month);

  const [invoices, total] = await Promise.all([
    SubscriptionInvoice.find(filter)
      .populate("user", "name phone")
      .sort({ billingMonth: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    SubscriptionInvoice.countDocuments(filter),
  ]);
  res.json({ success: true, invoices, pagination: paginate(page, limit, total) });
};

// PATCH /api/invoices/admin/:id/mark-paid   { method, transactionId? }
// Customer cash/bKash e taka dile admin eta chapbe. Prothom invoice paid hole subscription active hobe.
export const markInvoicePaid = async (req, res) => {
  const invoice = await SubscriptionInvoice.findById(req.params.id);
  if (!invoice) throw new ApiError(404, "Invoice paoa jayni");
  if (invoice.status === "paid") throw new ApiError(409, "Ei invoice already paid");
  if (invoice.status === "cancelled") throw new ApiError(400, "Cancel kora invoice paid kora jay na");

  invoice.status = "paid";
  invoice.payment = {
    method: req.body.method,
    transactionId: req.body.transactionId,
    paidAt: new Date(),
    receivedBy: req.user._id,
  };
  await invoice.save();

  await Subscription.updateOne(
    { _id: invoice.subscription, status: "pending_payment" },
    { $set: { status: "active" } }
  );

  res.json({ success: true, invoice });
};

// POST /api/invoices/admin/generate   { month?: "2026-12" }
// Cron er moto, kintu hate chalano jay. month na dile porer mash.
export const generateInvoices = async (req, res) => {
  const month = req.body?.month || nextMonthKey(monthKey(today()));
  const result = await generateInvoicesForMonth(month);
  res.json({ success: true, ...result });
};