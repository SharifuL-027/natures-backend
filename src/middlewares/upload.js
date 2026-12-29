import multer from "multer";
import ApiError from "../utils/ApiError.js";

// File disk e na rekhe memory te nei, tarpor Cloudinary te pathai
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 }, // 5MB, max 5ta
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|webp)$/.test(file.mimetype)) return cb(null, true);
    cb(new ApiError(400, "Shudhu jpg, png ba webp image deya jabe"));
  },
});