import { z } from "zod";

// url can be "" when the admin removes the cover image
const coverImage = z.object({
  url: z.union([z.string().url("Enter a valid image URL"), z.literal("")]),
  publicId: z.string().optional(),
});

export const createBlogSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(150),
  slug: z.string().trim().min(1).optional(), // generated from the title when empty
  excerpt: z.string().trim().max(300, "Excerpt can be 300 characters at most").optional(),
  content: z.string().trim().min(20, "Content must be at least 20 characters").max(50000),
  coverImage: coverImage.optional(),
  author: z.string().trim().min(1).max(60).optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
});

// No defaults here, so an update never resets a field the admin did not send
export const updateBlogSchema = createBlogSchema.partial();