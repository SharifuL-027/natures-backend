import { getSettings } from "../services/setting.service.js";
import { DISTRICTS } from "../utils/districts.js";

const shippingView = (s) => ({
  insideDhakaCharge: s.shipping.insideDhakaCharge,
  outsideDhakaCharge: s.shipping.outsideDhakaCharge,
  freeDeliveryAbove: s.shipping.freeDeliveryAbove,
});

// GET /api/settings/shipping   (public)
// The checkout page uses this to show the delivery charge and the district list.
export const getShipping = async (req, res) => {
  const settings = await getSettings();
  res.json({ success: true, shipping: shippingView(settings), districts: DISTRICTS });
};

// PUT /api/settings/shipping   (admin)
export const updateShipping = async (req, res) => {
  const settings = await getSettings();
  settings.shipping = { ...shippingView(settings), ...req.body };
  await settings.save();
  res.json({ success: true, shipping: shippingView(settings) });
};