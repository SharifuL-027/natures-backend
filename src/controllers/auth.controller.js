import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { setAuthCookies, clearAuthCookies, verifyRefreshToken } from "../utils/token.js";

const sanitize = (user) => {
  const obj = user.toObject();
  delete obj.password;
  delete obj.__v;
  return obj;
};

// POST /api/auth/register
export const register = async (req, res) => {
  const { name, phone, password } = req.body;
  const email = req.body.email || undefined; // "" hole email save hobe na

  const conditions = [{ phone }];
  if (email) conditions.push({ email });
  if (await User.exists({ $or: conditions })) {
    throw new ApiError(409, "Ei phone ba email diye already account ache");
  }

  // role sobsomoy customer. Client theke role newa hoy na.
  const user = await User.create({ name, phone, email, password, role: "customer" });

  setAuthCookies(res, user._id);
  res.status(201).json({ success: true, user: sanitize(user) });
};

// POST /api/auth/login
export const login = async (req, res) => {
  const { identifier, password } = req.body;

  const query = identifier.includes("@")
    ? { email: identifier.toLowerCase() }
    : { phone: identifier };

  const user = await User.findOne(query).select("+password");
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, "Phone/email ba password vul");
  }
  if (!user.isActive) throw new ApiError(403, "Apnar account ti inactive kora ache");

  await User.updateOne({ _id: user._id }, { lastLoginAt: new Date() });

  setAuthCookies(res, user._id);
  res.json({ success: true, user: sanitize(user) });
};

// POST /api/auth/refresh  (access token expire hole frontend eta call korbe)
export const refresh = async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) throw new ApiError(401, "Refresh token nai, abar login korun");

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    clearAuthCookies(res);
    throw new ApiError(401, "Session shesh, abar login korun");
  }

  const user = await User.findById(payload.id);
  if (!user || !user.isActive) {
    clearAuthCookies(res);
    throw new ApiError(401, "User paoa jayni");
  }

  setAuthCookies(res, user._id);
  res.json({ success: true });
};

// POST /api/auth/logout
export const logout = async (req, res) => {
  clearAuthCookies(res);
  res.json({ success: true, message: "Logout hoyeche" });
};

// GET /api/auth/me
export const getMe = async (req, res) => {
  res.json({ success: true, user: sanitize(req.user) });
};