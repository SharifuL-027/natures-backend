import { Router } from "express";
import {
  getProducts,
  getProductBySlug,
  getAdminProducts,
  getAdminProductById,
  createProduct,
  updateProduct,
  deactivateProduct,
} from "../controllers/product.controller.js";
import { protect } from "../middlewares/auth.js";
import { authorize } from "../middlewares/role.js";
import { validate } from "../middlewares/validate.js";
import { createProductSchema, updateProductSchema } from "../validator/product.validator.js";

const router = Router();

router.get("/", getProducts);

// Admin. Eigulo "/:slug" er AGE thakte hobe, noile "admin" ke slug dhore nebe
router.get("/admin/all", protect, authorize("admin"), getAdminProducts);
router.get("/admin/:id", protect, authorize("admin"), getAdminProductById);
router.post("/", protect, authorize("admin"), validate(createProductSchema), createProduct);
router.put("/:id", protect, authorize("admin"), validate(updateProductSchema), updateProduct);
router.delete("/:id", protect, authorize("admin"), deactivateProduct);

router.get("/:slug", getProductBySlug);

export default router;