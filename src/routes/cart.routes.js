import { Router } from "express";
import { getCart, previewCart, addItem, updateItem, removeItem, clearCart } from "../controllers/cart.controller.js";
import { protect } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { addToCartSchema, updateCartItemSchema } from "../validator/cart.validator.js";
import { previewCartSchema } from "../validator/order.validator.js";

const router = Router();

// Public: the cart lives in the browser, this returns live prices and stock for it
router.post("/preview", validate(previewCartSchema), previewCart);

router.use(protect);

router.get("/", getCart);
router.delete("/", clearCart);
router.post("/items", validate(addToCartSchema), addItem);
router.put("/items/:itemId", validate(updateCartItemSchema), updateItem);
router.delete("/items/:itemId", removeItem);

export default router;