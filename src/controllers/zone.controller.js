import DeliveryZone from "../models/DeliveryZone.js";
import User from "../models/User.js";
import Subscription from "../models/Subscription.js";
import ApiError from "../utils/ApiError.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/zones  (public, shudhu active. Address form er dropdown e lagbe)
export const getZones = async (req, res) => {
  const zones = await DeliveryZone.find({ isActive: true }).sort({ name: 1 });
  res.json({ success: true, zones });
};

// GET /api/zones/check?area=Dhanmondi  (public)
// Zone er naam ba areas list er kono ekta match korle available
export const checkArea = async (req, res) => {
  const area = String(req.query.area || "").trim();
  if (!area) throw new ApiError(400, "area dite hobe, e.g. ?area=Dhanmondi");

  const rx = new RegExp(`^${escapeRegex(area)}$`, "i");
  const zone = await DeliveryZone.findOne({ isActive: true, $or: [{ name: rx }, { areas: rx }] });

  res.json({ success: true, available: Boolean(zone), zone: zone || null });
};

// GET /api/zones/admin/all
export const getAllZonesAdmin = async (req, res) => {
  const zones = await DeliveryZone.find().sort({ name: 1 });
  res.json({ success: true, zones });
};

// POST /api/zones
export const createZone = async (req, res) => {
  const zone = await DeliveryZone.create(req.body);
  res.status(201).json({ success: true, zone });
};

// PUT /api/zones/:id
export const updateZone = async (req, res) => {
  const zone = await DeliveryZone.findById(req.params.id);
  if (!zone) throw new ApiError(404, "Zone paoa jayni");

  const { slots, ...data } = req.body;
  Object.assign(zone, data);

  // Slot er shudhu je field pathano hoyeche setai bodlabe (baki field ager moto thakbe)
  if (slots) {
    for (const slot of ["mid_day", "evening"]) {
      for (const [key, value] of Object.entries(slots[slot] || {})) {
        zone.set(`slots.${slot}.${key}`, value);
      }
    }
  }

  await zone.save();
  res.json({ success: true, zone });
};

// DELETE /api/zones/:id
export const deleteZone = async (req, res) => {
  const zone = await DeliveryZone.findById(req.params.id);
  if (!zone) throw new ApiError(404, "Zone paoa jayni");

  const [usedByUser, usedBySubscription] = await Promise.all([
    User.exists({ "addresses.zone": zone._id }),
    Subscription.exists({ "deliveryAddress.zone": zone._id }),
  ]);
  if (usedByUser || usedBySubscription) {
    throw new ApiError(409, "Ei zone e address ba subscription ache. Delete na kore isActive: false korun");
  }

  await zone.deleteOne();
  res.json({ success: true, message: "Zone delete hoyeche" });
};