import { Router } from "express";
import {
  getPosts,
  getPostBySlug,
  getAdminPosts,
  getAdminPostById,
  createPost,
  updatePost,
  deletePost,
} from "../controllers/blog.controller.js";
import { protect } from "../middlewares/auth.js";
import { authorize } from "../middlewares/role.js";
import { validate } from "../middlewares/validate.js";
import { createBlogSchema, updateBlogSchema } from "../validator/blog.validator.js";

const router = Router();

router.get("/", getPosts);

// Admin. These must come BEFORE "/:slug", otherwise "admin" is taken as a slug
router.get("/admin/all", protect, authorize("admin"), getAdminPosts);
router.get("/admin/:id", protect, authorize("admin"), getAdminPostById);
router.post("/", protect, authorize("admin"), validate(createBlogSchema), createPost);
router.put("/:id", protect, authorize("admin"), validate(updateBlogSchema), updatePost);
router.delete("/:id", protect, authorize("admin"), deletePost);

router.get("/:slug", getPostBySlug);

export default router;
