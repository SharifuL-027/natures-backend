import { Router } from "express";
import { protect } from "../middlewares/auth.js";
import { authorize } from "../middlewares/role.js";
import { upload } from "../middlewares/upload.js";
import { uploadImages, deleteImage } from "../controllers/upload.controller.js";

const router = Router();

router.use(protect, authorize("admin"));

router.post("/", upload.array("images", 5), uploadImages);
router.delete("/", deleteImage);

export default router;