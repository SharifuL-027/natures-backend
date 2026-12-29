import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { verifyAccessToken } from "../utils/token.js";

/**
 * Login kora user chai. Token cookie (accessToken) ba
 * Authorization: Bearer <token> header theke nei.
 */
export const protect = async (req, res, next) => {
  let token = req.cookies?.accessToken;

  const header = req.headers.authorization;
  if (!token && header?.startsWith("Bearer ")) token = header.split(" ")[1];

  if (!token) throw new ApiError(401, "Age login korun");

  const payload = verifyAccessToken(token); // fail hole error.js 401 dey
  const user = await User.findById(payload.id);

  if (!user || !user.isActive) throw new ApiError(401, "User paoa jayni ba account inactive");

  req.user = user;
  next();
};

/**
 * For routes that work for guests AND logged-in users (guest checkout).
 * - No token: continue as a guest (req.user stays undefined).
 * - Token present: it must be valid. An expired token gives 401, so the frontend
 *   refreshes it and retries, instead of silently placing the order as a guest.
 */
export const optionalAuth = async (req, res, next) => {
  const header = req.headers.authorization;
  const hasToken = req.cookies?.accessToken || header?.startsWith("Bearer ");
  if (!hasToken) return next();
  return protect(req, res, next);
};