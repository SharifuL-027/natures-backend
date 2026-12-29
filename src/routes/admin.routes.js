import { Router } from "express";
import { getDashboard, getUsers, setUserActive } from "../controllers/admin.controller.js";
import { protect } from "../middlewares/auth.js";
import { authorize } from "../middlewares/role.js";
import { validate } from "../middlewares/validate.js";
import { setUserActiveSchema } from "../validator/admin.validator.js";

const router = Router();

// Every route here is admin only
router.use(protect, authorize("admin"));

router.get("/dashboard", getDashboard);
router.get("/users", getUsers);
router.patch("/users/:id/active", validate(setUserActiveSchema), setUserActive);

export default router;