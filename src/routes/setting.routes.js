import { Router } from "express";
import { getShipping, updateShipping } from "../controllers/setting.controller.js";
import { protect } from "../middlewares/auth.js";
import { authorize } from "../middlewares/role.js";
import { validate } from "../middlewares/validate.js";
import { updateShippingSchema } from "../validator/setting.validator.js";

const router = Router();

router.get("/shipping", getShipping);
router.put("/shipping", protect, authorize("admin"), validate(updateShippingSchema), updateShipping);

export default router;