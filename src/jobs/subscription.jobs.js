import cron from "node-cron";
import { monthKey, nextMonthKey, today } from "../utils/date.js";
import { generateInvoicesForMonth, markOverdueInvoices } from "../services/subscription.service.js";

const options = { timezone: "Asia/Dhaka" }; // na dile server UTC te chalbe, shomoy vul hobe

const safe = (name, fn) => async () => {
  try {
    await fn();
  } catch (err) {
    console.error(`[job:${name}] failed:`, err);
  }
};

export const startJobs = () => {
  // Protimash er 25 tarikh shokal 9 tay: porer mash er invoice
  cron.schedule(
    "0 9 25 * *",
    safe("invoices", async () => {
      const key = nextMonthKey(monthKey(today()));
      console.log("[job:invoices]", await generateInvoicesForMonth(key));
    }),
    options
  );

  // Protidin raat 12:10 e: due date por hoye gele unpaid -> overdue
  cron.schedule(
    "10 0 * * *",
    safe("overdue", async () => {
      console.log("[job:overdue] marked:", await markOverdueInvoices(today()));
    }),
    options
  );

  console.log("Cron jobs started (Asia/Dhaka)");
};