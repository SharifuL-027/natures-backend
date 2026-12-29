import Setting from "../models/Setting.js";
import { DHAKA } from "../utils/districts.js";

// The settings document is created the first time it is needed
export const getSettings = async () => {
  let settings = await Setting.findOne({ key: "main" });
  if (!settings) {
    try {
      settings = await Setting.create({ key: "main" });
    } catch (err) {
      if (err.code !== 11000) throw err; // two requests created it at the same time
      settings = await Setting.findOne({ key: "main" });
    }
  }
  return settings;
};

export const calcDeliveryCharge = (shipping, district, subtotal) => {
  if (shipping.freeDeliveryAbove > 0 && subtotal >= shipping.freeDeliveryAbove) return 0;
  return district === DHAKA ? shipping.insideDhakaCharge : shipping.outsideDhakaCharge;
};