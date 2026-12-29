import Subscription from "../models/Subscription.js";
import SubscriptionInvoice from "../models/SubscriptionInvoice.js";
import DeliveryZone from "../models/DeliveryZone.js";
import ApiError from "../utils/ApiError.js";
import { runsOn } from "../utils/schedule.js";
import {
  DAY,
  dhakaNow,
  eachDay,
  monthEnd,
  monthStart,
  toMinutes,
} from "../utils/date.js";

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Customer ei tarikh er jonno change (skip/pause/start) korte parbe kina.
 * Niyom: ager din zone er cutoff time (e.g. 22:00) porjonto.
 */
export const assertBeforeCutoff = (zone, slot, date) => {
  const now = dhakaNow();
  const daysAway = Math.round((date - now.date) / DAY);

  if (daysAway < 1) throw new ApiError(400, "Ajker ba ager tarikh e change kora jabe na");

  const cutoff = zone?.slots?.[slot]?.cutoffTime || "22:00";
  if (daysAway === 1 && now.minutes >= toMinutes(cutoff)) {
    throw new ApiError(400, `Kal er jonno change korar shomoy shesh (ager raat ${cutoff} porjonto chhilo)`);
  }
};

const makeInvoiceNumber = (key) =>
  `INV-${key.replace("-", "")}-${Math.random().toString(36).slice(2, 7).toUpperCase().padEnd(5, "0")}`;

/**
 * Ek mash er invoice banay. Already thakle notun banay na (cron duibar chalaleo kono somossa nai).
 * Oi mash e kono delivery na porle invoice hoy na (invoice: null).
 * Return: { invoice, created }
 */
export const buildInvoice = async (sub, key) => {
  const existing = await SubscriptionInvoice.findOne({ subscription: sub._id, billingMonth: key });
  if (existing) return { invoice: existing, created: false };

  const from = sub.startDate > monthStart(key) ? sub.startDate : monthStart(key);
  let to = monthEnd(key);
  if (sub.endDate && sub.endDate < to) to = sub.endDate;
  if (from > to) return { invoice: null, created: false };

  const deliveryCount = eachDay(from, to).filter((d) => runsOn(sub, d)).length;
  if (deliveryCount === 0) return { invoice: null, created: false };

  const zone = await DeliveryZone.findById(sub.deliveryAddress.zone);
  const itemsTotal = round2(deliveryCount * sub.quantity * sub.unitPrice);
  const deliveryCharge = round2(deliveryCount * (zone?.subscriptionDeliveryCharge || 0));

  const data = {
    subscription: sub._id,
    user: sub.user,
    billingMonth: key,
    periodStart: from,
    periodEnd: to,
    productName: sub.productName,
    variantLabel: sub.variantLabel,
    unitPrice: sub.unitPrice,
    quantity: sub.quantity,
    deliveryCount,
    itemsTotal,
    deliveryCharge,
    total: round2(itemsTotal + deliveryCharge),
    dueDate: from, // prothom mash e startDate, porer mash gulo te 1 tarikh
  };

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const invoice = await SubscriptionInvoice.create({ ...data, invoiceNumber: makeInvoiceNumber(key) });
      return { invoice, created: true };
    } catch (err) {
      if (err.code !== 11000) throw err;
      if (err.keyPattern?.invoiceNumber) continue; // number mile gelo, abar chesta
      // Onno ekta request ekoi shomoy e banay felse
      const invoice = await SubscriptionInvoice.findOne({ subscription: sub._id, billingMonth: key });
      return { invoice, created: false };
    }
  }
  throw new Error("Invoice number toiri kora jayni");
};

// Shob active subscription er jonno ei mashe invoice banay (cron + admin button)
export const generateInvoicesForMonth = async (key) => {
  const subs = await Subscription.find({ status: "active" });
  let created = 0;
  let existing = 0;
  let noDelivery = 0;

  for (const sub of subs) {
    const { invoice, created: isNew } = await buildInvoice(sub, key);
    if (!invoice) noDelivery++;
    else if (isNew) created++;
    else existing++;
  }
  return { month: key, subscriptions: subs.length, created, existing, noDelivery };
};

// Due date par hoye gele unpaid -> overdue
export const markOverdueInvoices = async (todayDate) => {
  const result = await SubscriptionInvoice.updateMany(
    { status: "unpaid", dueDate: { $lt: todayDate } },
    { $set: { status: "overdue" } }
  );
  return result.modifiedCount;
};