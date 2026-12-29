import mongoose from "mongoose";

const blogSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    excerpt: { type: String, trim: true, maxlength: 300, default: "" }, // short text for cards
    content: { type: String, required: true, maxlength: 50000 },
    coverImage: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
    },
    author: { type: String, trim: true, default: "Nature's Dairy" },
    tags: [{ type: String, trim: true }],
    isPublished: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false }, // only one post is featured at a time (shown first)
    publishedAt: Date, // set the first time the post is published
  },
  { timestamps: true }
);

blogSchema.index({ isPublished: 1, publishedAt: -1 });

export default mongoose.model("Blog", blogSchema);