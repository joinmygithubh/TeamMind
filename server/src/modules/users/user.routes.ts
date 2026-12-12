import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { storageProvider } from "../../integrations/storage/storageProvider.js";
import { authenticate } from "../../middleware/auth.js";
import { validateRequest } from "../../middleware/validate.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { NotFoundError, ValidationError } from "../../utils/errors.js";
import { User } from "./user.model.js";

const router = Router();

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.mimetype)) {
      cb(new ValidationError("Only PNG, JPEG, and WEBP avatars are allowed"));
      return;
    }
    cb(null, true);
  },
});

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  notificationPreferences: z
    .object({
      inApp: z.boolean().optional(),
      email: z.boolean().optional(),
      taskAssigned: z.boolean().optional(),
      mentions: z.boolean().optional(),
      documentIndexed: z.boolean().optional(),
    })
    .optional(),
});

router.use(authenticate);

router.get("/me", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await User.findById(req.user!.id)
      .select("name email avatarUrl isSuperAdmin emailVerified notificationPreferences createdAt")
      .lean();
    if (!user) throw new NotFoundError("User not found");
    sendSuccess(res, { ...user, id: user._id.toString() });
  } catch (err) {
    next(err);
  }
});

router.patch(
  "/me",
  validateRequest({ body: updateProfileSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await User.findById(req.user!.id);
      if (!user) throw new NotFoundError("User not found");
      if (req.body.name) user.name = req.body.name;
      if (req.body.notificationPreferences) {
        user.notificationPreferences = {
          ...user.notificationPreferences,
          ...req.body.notificationPreferences,
        };
      }
      await user.save();
      sendSuccess(res, {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        notificationPreferences: user.notificationPreferences,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/me/avatar",
  avatarUpload.single("avatar"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new ValidationError("Avatar image file is required");
      }
      const ext = req.file.mimetype.split("/")[1] || "png";
      const key = `avatars/${req.user!.id}-${Date.now()}.${ext}`;
      await storageProvider.upload({
        key,
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
      });
      const avatarUrl = `/api/v1/users/avatars/${encodeURIComponent(key)}`;
      await User.updateOne({ _id: req.user!.id }, { $set: { avatarUrl } });
      sendSuccess(res, { avatarUrl });
    } catch (err) {
      next(err);
    }
  }
);

router.get("/avatars/:key", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const key = decodeURIComponent(req.params.key);
    const buffer = await storageProvider.getBuffer(key);
    res.setHeader("Content-Type", "image/png");
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

export default router;
