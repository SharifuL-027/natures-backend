import { Router } from "express";
import {
  getZones,
  checkArea,
  getAllZonesAdmin,
  createZone,
  updateZone,
  deleteZone,
} from "../controllers/zone.controller.js";
import { protect } from "../middlewares/auth.js";
import { authorize } from "../middlewares/role.js";
import { validate } from "../middlewares/validate.js";
import { createZoneSchema, updateZoneSchema } from "../validator/zone.validator.js";

const router = Router();

router.get("/", getZones);
router.get("/check", checkArea);

// Admin
router.get("/admin/all", protect, authorize("admin"), getAllZonesAdmin);
router.post("/", protect, authorize("admin"), validate(createZoneSchema), createZone);
router.put("/:id", protect, authorize("admin"), validate(updateZoneSchema), updateZone);
router.delete("/:id", protect, authorize("admin"), deleteZone);

export default router;