import slugify from "slugify";

/**
 * Unique slug banay. "Full Cream Milk" -> "full-cream-milk"
 * Already thakle "full-cream-milk-2", "-3" ...
 * Bangla naam hole slug khali ashe, tai fallback ache (admin nijer slug dite parbe).
 */
export const generateUniqueSlug = async (Model, text, excludeId = null) => {
  const base = slugify(text, { lower: true, strict: true, trim: true }) || `item-${Date.now()}`;

  let slug = base;
  let counter = 1;

  const exists = (s) =>
    Model.exists({ slug: s, ...(excludeId && { _id: { $ne: excludeId } }) });

  while (await exists(slug)) {
    counter += 1;
    slug = `${base}-${counter}`;
  }
  return slug;
};