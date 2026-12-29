import Product from "../models/Product.js";
import ApiError from "../utils/ApiError.js";
import { generateUniqueSlug } from "../utils/slug.js";

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { minPrice: 1 },
  price_desc: { minPrice: -1 },
  rating: { ratingAvg: -1 },
  name: { name: 1 },
};

const getPaging = (query) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || 12, 1), 50);
  return { page, limit, skip: (page - 1) * limit };
};

const pagination = (page, limit, total) => ({
  page,
  limit,
  total,
  pages: Math.ceil(total / limit),
});

// Customers must not see inactive variants
const publicShape = (p) => ({ ...p, variants: (p.variants || []).filter((v) => v.isActive) });

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/products
// ?q=milk&subscribable=true&featured=true&minPrice=50&maxPrice=500&sort=price_asc&page=1&limit=12
export const getProducts = async (req, res) => {
  const { q, subscribable, featured, minPrice, maxPrice, sort } = req.query;
  const { page, limit, skip } = getPaging(req.query);

  const filter = { isActive: true };

  if (subscribable === "true") filter.isSubscribable = true;
  if (featured === "true") filter.isFeatured = true;

  const min = Number(minPrice);
  const max = Number(maxPrice);
  if (minPrice && !Number.isNaN(min)) filter.minPrice = { ...filter.minPrice, $gte: min };
  if (maxPrice && !Number.isNaN(max)) filter.minPrice = { ...filter.minPrice, $lte: max };

  if (q) filter.$text = { $search: String(q) };

  const sortBy = SORTS[String(sort)] || SORTS.newest;

  const [products, total] = await Promise.all([
    Product.find(filter).sort(sortBy).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    products: products.map(publicShape),
    pagination: pagination(page, limit, total),
  });
};

// GET /api/products/:slug
export const getProductBySlug = async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, isActive: true }).lean();
  if (!product) throw new ApiError(404, "Product not found");

  res.json({ success: true, product: publicShape(product) });
};

// ---------------- Admin ----------------

// GET /api/products/admin/all?q=&isActive=true|false&page=1
export const getAdminProducts = async (req, res) => {
  const { q, isActive } = req.query;
  const { page, limit, skip } = getPaging(req.query);

  const filter = {};
  if (q) filter.name = { $regex: escapeRegex(String(q)), $options: "i" };
  if (isActive === "true") filter.isActive = true;
  if (isActive === "false") filter.isActive = false;

  const [products, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);

  res.json({ success: true, products, pagination: pagination(page, limit, total) });
};

// GET /api/products/admin/:id
export const getAdminProductById = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, "Product not found");
  res.json({ success: true, product });
};

// POST /api/products
export const createProduct = async (req, res) => {
  const data = req.body;

  const slug = await generateUniqueSlug(Product, data.slug || data.name);
  const product = await Product.create({ ...data, slug });

  res.status(201).json({ success: true, product });
};

// PUT /api/products/:id
export const updateProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, "Product not found");

  const { slug, ...data } = req.body;

  // Changing the name does not change the slug (keeps URLs stable). Send a slug to change it.
  if (slug) product.slug = await generateUniqueSlug(Product, slug, product._id);

  Object.assign(product, data);
  await product.save(); // save() recalculates minPrice

  res.json({ success: true, product });
};

// DELETE /api/products/:id
// Not a hard delete: we only deactivate, because old orders and subscriptions reference the product.
export const deactivateProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, "Product not found");

  product.isActive = false;
  await product.save();

  res.json({ success: true, message: "Product deactivated (it no longer shows in the shop)" });
};