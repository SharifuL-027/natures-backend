import { Router } from "express";
import {
  getMyOrders,
  getOrderById,
  cancelMyOrder,
  getAllOrders,
  updateOrderStatus,
  checkout,
  trackOrder,
} from "../controllers/order.controller.js";
import { protect, optionalAuth } from "../middlewares/auth.js";
import { authorize } from "../middlewares/role.js";
import { validate } from "../middlewares/validate.js";
import {
  updateOrderStatusSchema,
  checkoutSchema,
  trackOrderSchema,
} from "../validator/order.validator.js";

const router = Router();

// Public: guests can order normal products and track an order with order number + phone
router.post("/checkout", optionalAuth, validate(checkoutSchema), checkout);
router.post("/track", validate(trackOrderSchema), trackOrder);

router.use(protect);

router.get("/my", getMyOrders);

// Admin. "/:id" er AGE thakte hobe
router.get("/admin/all", authorize("admin"), getAllOrders);
router.patch("/admin/:id/status", authorize("admin"), validate(updateOrderStatusSchema), updateOrderStatus);

router.get("/:id", getOrderById);
router.patch("/:id/cancel", cancelMyOrder);

export default router;