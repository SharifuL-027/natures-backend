import cloudinary from "../config/cloudinary.js";
import ApiError from "../utils/ApiError.js";

const uploadBuffer = (buffer, folder) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });

// Cloudinary folder for each ?folder= value. Anything else goes to products.
const FOLDERS = {
  categories: "naturestock/categories",
  blog: "naturestock/blog",
};

// POST /api/uploads?folder=products|categories|blog   (form-data, field name: images)
export const uploadImages = async (req, res) => {
  if (!req.files?.length) throw new ApiError(400, "Kono image deya hoyni");

  const folder = FOLDERS[req.query.folder] || "naturestock/products";

  const images = await Promise.all(
    req.files.map(async (file) => {
      const result = await uploadBuffer(file.buffer, folder);
      return { url: result.secure_url, publicId: result.public_id };
    })
  );

  res.status(201).json({ success: true, images });
};

// DELETE /api/uploads   body: { "publicId": "naturestock/products/abc" }
export const deleteImage = async (req, res) => {
  const { publicId } = req.body;
  if (!publicId || !String(publicId).startsWith("naturestock/")) {
    throw new ApiError(400, "Valid publicId din");
  }
  await cloudinary.uploader.destroy(publicId);
  res.json({ success: true, message: "Image delete hoyeche" });
};