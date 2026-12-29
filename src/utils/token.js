import jwt from "jsonwebtoken";

const ACCESS_TTL_MS = 15 * 60 * 1000; // 15 minute
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 din

export const signAccessToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "15m" });

export const signRefreshToken = (id) =>
  jwt.sign({ id }, process.env.JWT_REFRESH_SECRET, { expiresIn: "7d" });

export const verifyAccessToken = (token) => jwt.verify(token, process.env.JWT_SECRET);
export const verifyRefreshToken = (token) => jwt.verify(token, process.env.JWT_REFRESH_SECRET);

// COOKIE_SAMESITE in .env: "lax" (default) when frontend and backend share a site,
// "none" when they are deployed on different domains (this needs HTTPS, so secure is forced on).
const cookieBase = () => {
  const sameSite = (process.env.COOKIE_SAMESITE || "lax").toLowerCase();
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || sameSite === "none",
    sameSite,
  };
};

export const setAuthCookies = (res, userId) => {
  res.cookie("accessToken", signAccessToken(userId), {
    ...cookieBase(),
    maxAge: ACCESS_TTL_MS,
    path: "/",
  });
  res.cookie("refreshToken", signRefreshToken(userId), {
    ...cookieBase(),
    maxAge: REFRESH_TTL_MS,
    path: "/api/auth", // shudhu auth route e jabe
  });
};

export const clearAuthCookies = (res) => {
  res.clearCookie("accessToken", { ...cookieBase(), path: "/" });
  res.clearCookie("refreshToken", { ...cookieBase(), path: "/api/auth" });
};