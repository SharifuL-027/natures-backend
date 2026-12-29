import ApiError from "../utils/ApiError.js";

/**
 * protect er por use korben.
 * Use: router.get("/", protect, authorize("admin"), handler)
 */
export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new ApiError(403, "Apnar ei kaj korar permission nai");
    }
    next();
  };
