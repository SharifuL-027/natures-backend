import Blog from "../models/Blog.js";
import cloudinary from "../config/cloudinary.js";
import ApiError from "../utils/ApiError.js";
import { generateUniqueSlug } from "../utils/slug.js";

const getPaging = (query, defaultLimit = 9) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || defaultLimit, 1), 50);
  return { page, limit, skip: (page - 1) * limit };
};

const pagination = (page, limit, total) => ({ page, limit, total, pages: Math.ceil(total / limit) });

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const searchFilter = (q) => {
  const rx = { $regex: escapeRegex(String(q)), $options: "i" };
  return { $or: [{ title: rx }, { excerpt: rx }, { tags: rx }] };
};

// Only one post can be featured: when one is featured, every other post is un-featured
const unfeatureOthers = (id) => Blog.updateMany({ _id: { $ne: id }, isFeatured: true }, { isFeatured: false });

// ---------------- Public ----------------

// GET /api/blog?q=&page=1&limit=9
// Only published posts, no content in the list.
// "featured" is the post the admin picked to show first (page 1 only). It is left out of "posts".
export const getPosts = async (req, res) => {
  const { q } = req.query;
  const { page, limit, skip } = getPaging(req.query);

  // While searching, the featured post is a normal result
  const featuredPost = q ? null : await Blog.findOne({ isPublished: true, isFeatured: true }).select("-content").lean();

  const filter = {
    isPublished: true,
    ...(featuredPost && { _id: { $ne: featuredPost._id } }),
    ...(q && searchFilter(q)),
  };

  const [posts, total] = await Promise.all([
    Blog.find(filter).select("-content").sort({ publishedAt: -1 }).skip(skip).limit(limit).lean(),
    Blog.countDocuments(filter),
  ]);

  res.json({ success: true, featured: page === 1 ? featuredPost : null, posts, pagination: pagination(page, limit, total) });
};

// GET /api/blog/:slug   (the post + 3 other recent posts)
export const getPostBySlug = async (req, res) => {
  const post = await Blog.findOne({ slug: req.params.slug, isPublished: true }).lean();
  if (!post) throw new ApiError(404, "Post not found");

  const related = await Blog.find({ isPublished: true, _id: { $ne: post._id } })
    .select("-content")
    .sort({ publishedAt: -1 })
    .limit(3)
    .lean();

  res.json({ success: true, post, related });
};

// ---------------- Admin ----------------

// GET /api/blog/admin/all?q=&status=published|draft&page=1
export const getAdminPosts = async (req, res) => {
  const { q, status } = req.query;
  const { page, limit, skip } = getPaging(req.query, 10);

  const filter = { ...(q && searchFilter(q)) };
  if (status === "published") filter.isPublished = true;
  if (status === "draft") filter.isPublished = false;

  const [posts, total] = await Promise.all([
    Blog.find(filter).select("-content").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Blog.countDocuments(filter),
  ]);

  res.json({ success: true, posts, pagination: pagination(page, limit, total) });
};

// GET /api/blog/admin/:id
export const getAdminPostById = async (req, res) => {
  const post = await Blog.findById(req.params.id);
  if (!post) throw new ApiError(404, "Post not found");
  res.json({ success: true, post });
};

// POST /api/blog
export const createPost = async (req, res) => {
  const data = req.body;

  const slug = await generateUniqueSlug(Blog, data.slug || data.title);
  const post = await Blog.create({
    ...data,
    slug,
    ...(data.isPublished && { publishedAt: new Date() }),
  });
  if (post.isFeatured) await unfeatureOthers(post._id);

  res.status(201).json({ success: true, post });
};

// PUT /api/blog/:id
export const updatePost = async (req, res) => {
  const post = await Blog.findById(req.params.id);
  if (!post) throw new ApiError(404, "Post not found");

  const { slug, ...data } = req.body;

  // Changing the title does not change the slug (keeps links stable). Send a slug to change it.
  if (slug) post.slug = await generateUniqueSlug(Blog, slug, post._id);

  post.set(data);
  if (post.isPublished && !post.publishedAt) post.publishedAt = new Date();
  await post.save();
  if (post.isFeatured) await unfeatureOthers(post._id);

  res.json({ success: true, post });
};

// DELETE /api/blog/:id   (nothing else points at a post, so this is a real delete)
export const deletePost = async (req, res) => {
  const post = await Blog.findById(req.params.id);
  if (!post) throw new ApiError(404, "Post not found");

  // Best effort: remove the cover image from Cloudinary too
  if (post.coverImage?.publicId) {
    try {
      await cloudinary.uploader.destroy(post.coverImage.publicId);
    } catch {
      // The post is deleted anyway
    }
  }

  await post.deleteOne();
  res.json({ success: true, message: "Post deleted" });
};