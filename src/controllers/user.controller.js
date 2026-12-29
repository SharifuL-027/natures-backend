import User from "../models/User.js";
import DeliveryZone from "../models/DeliveryZone.js";
import ApiError from "../utils/ApiError.js";

const MAX_ADDRESSES = 5;

const sanitize = (user) => {
  const obj = user.toObject();
  delete obj.password;
  delete obj.__v;
  return obj;
};

const assertZoneActive = async (zoneId) => {
  const zone = await DeliveryZone.findOne({ _id: zoneId, isActive: true });
  if (!zone) throw new ApiError(400, "Ei zone e ekhon delivery hoy na");
};

// Ekta address obosshoi default thakbe (kono address thakle)
const ensureOneDefault = (user) => {
  if (user.addresses.length && !user.addresses.some((a) => a.isDefault)) {
    user.addresses[0].isDefault = true;
  }
};

const unsetDefaults = (user) => user.addresses.forEach((a) => (a.isDefault = false));

// ---------------- Profile ----------------

// PUT /api/users/me
export const updateMe = async (req, res) => {
  const user = req.user;
  const { name, email, avatar } = req.body;

  if (name !== undefined) user.name = name;
  if (email !== undefined) user.email = email || undefined; // "" hole muche jabe
  if (avatar !== undefined) user.avatar = avatar;

  await user.save({ validateModifiedOnly: true }); // email duplicate hole error.js 409 dey
  res.json({ success: true, user: sanitize(user) });
};

// PUT /api/users/me/password
export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select("+password");
  if (!(await user.comparePassword(currentPassword))) {
    throw new ApiError(400, "Ager password vul");
  }

  user.password = newPassword; // pre-save hook hash korbe
  await user.save();

  res.json({ success: true, message: "Password bodlano hoyeche" });
};

// ---------------- Addresses ----------------

// GET /api/users/me/addresses
export const getAddresses = async (req, res) => {
  await req.user.populate({ path: "addresses.zone", select: "name city deliveryCharge isActive" });
  res.json({ success: true, addresses: req.user.addresses });
};

// POST /api/users/me/addresses
export const addAddress = async (req, res) => {
  const user = req.user;

  if (user.addresses.length >= MAX_ADDRESSES) {
    throw new ApiError(400, `Maximum ${MAX_ADDRESSES}ta address rakha jabe`);
  }
  await assertZoneActive(req.body.zone);

  const makeDefault = Boolean(req.body.isDefault) || user.addresses.length === 0;
  if (makeDefault) unsetDefaults(user);

  user.addresses.push({ ...req.body, isDefault: makeDefault });
  await user.save({ validateModifiedOnly: true });

  const address = user.addresses[user.addresses.length - 1];
  res.status(201).json({ success: true, address, addresses: user.addresses });
};

// PUT /api/users/me/addresses/:addressId
export const updateAddress = async (req, res) => {
  const user = req.user;
  const address = user.addresses.id(req.params.addressId);
  if (!address) throw new ApiError(404, "Address paoa jayni");

  if (req.body.zone) await assertZoneActive(req.body.zone);
  if (req.body.isDefault) unsetDefaults(user);

  address.set(req.body);
  ensureOneDefault(user);
  await user.save({ validateModifiedOnly: true });

  res.json({ success: true, address, addresses: user.addresses });
};

// PATCH /api/users/me/addresses/:addressId/default
export const setDefaultAddress = async (req, res) => {
  const user = req.user;
  const address = user.addresses.id(req.params.addressId);
  if (!address) throw new ApiError(404, "Address paoa jayni");

  unsetDefaults(user);
  address.isDefault = true;
  await user.save({ validateModifiedOnly: true });

  res.json({ success: true, addresses: user.addresses });
};

// DELETE /api/users/me/addresses/:addressId
// Subscription e address er snapshot rakha hoy, tai delete korle subscription e somossa hobe na
export const deleteAddress = async (req, res) => {
  const user = req.user;
  if (!user.addresses.id(req.params.addressId)) throw new ApiError(404, "Address paoa jayni");

  user.addresses.pull({ _id: req.params.addressId });
  ensureOneDefault(user);
  await user.save({ validateModifiedOnly: true });

  res.json({ success: true, addresses: user.addresses });
};