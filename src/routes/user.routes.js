import { Router } from "express";
import {
  updateMe,
  changePassword,
  getAddresses,
  addAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
} from "../controllers/user.controller.js";
import { protect } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import {
  updateProfileSchema,
  changePasswordSchema,
  createAddressSchema,
  updateAddressSchema,
} from "../validator/user.validator.js";

const router = Router();

router.use(protect); // ei file er shob route e login lagbe

router.put("/me", validate(updateProfileSchema), updateMe);
router.put("/me/password", validate(changePasswordSchema), changePassword);

router.get("/me/addresses", getAddresses);
router.post("/me/addresses", validate(createAddressSchema), addAddress);
router.put("/me/addresses/:addressId", validate(updateAddressSchema), updateAddress);
router.patch("/me/addresses/:addressId/default", setDefaultAddress);
router.delete("/me/addresses/:addressId", deleteAddress);

export default router;