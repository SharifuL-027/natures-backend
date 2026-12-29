import { Router } from "express";
import {
  createSubscription,
  getMySubscriptions,
  getSubscriptionById,
  pauseSubscription,
  resumeSubscription,
  skipDate,
  unskipDate,
  cancelSubscription,
  getAllSubscriptions,
  getDeliveryList,
  adminCancelSubscription,
} from "../controllers/subscription.controller.js";
import { protect } from "../middlewares/auth.js";
import { authorize } from "../middlewares/role.js";
import { validate } from "../middlewares/validate.js";
import {
  createSubscriptionSchema,
  pauseSchema,
  skipSchema,
} from "../validator/subsciption.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createSubscriptionSchema), createSubscription);
router.get("/my", getMySubscriptions);

// Admin. "/:id" er AGE thakte hobe
router.get("/admin/all", authorize("admin"), getAllSubscriptions);
router.get("/admin/deliveries", authorize("admin"), getDeliveryList);
router.post("/admin/:id/cancel", authorize("admin"), adminCancelSubscription);

router.get("/:id", getSubscriptionById);
router.post("/:id/pause", validate(pauseSchema), pauseSubscription);
router.post("/:id/resume", resumeSubscription);
router.post("/:id/skip", validate(skipSchema), skipDate);
router.post("/:id/unskip", validate(skipSchema), unskipDate);
router.post("/:id/cancel", cancelSubscription);

export default router;