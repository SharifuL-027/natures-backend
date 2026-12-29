import { Router } from "express";
import {
  getMyInvoices,
  getInvoiceById,
  getAllInvoices,
  markInvoicePaid,
  generateInvoices,
} from "../controllers/invoice.controller.js";
import { protect } from "../middlewares/auth.js";
import { authorize } from "../middlewares/role.js";
import { validate } from "../middlewares/validate.js";
import { markPaidSchema, generateInvoicesSchema } from "../validator/subsciption.validator.js";

const router = Router();

router.use(protect);

router.get("/my", getMyInvoices);

// Admin. "/:id" er AGE thakte hobe
router.get("/admin/all", authorize("admin"), getAllInvoices);
router.post("/admin/generate", authorize("admin"), validate(generateInvoicesSchema), generateInvoices);
router.patch("/admin/:id/mark-paid", authorize("admin"), validate(markPaidSchema), markInvoicePaid);

router.get("/:id", getInvoiceById);

export default router;