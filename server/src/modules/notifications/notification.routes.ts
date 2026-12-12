import { Router, type NextFunction, type Request, type Response } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireOrgMember } from "../../middleware/rbac.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { NotFoundError } from "../../utils/errors.js";
import { Notification } from "./notification.model.js";

const router = Router();
router.use(authenticate);

router.get("/", requireOrgMember, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const notifications = await Notification.find({
      userId: req.user!.id,
      organizationId: req.organizationId!,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const unreadCount = await Notification.countDocuments({
      userId: req.user!.id,
      organizationId: req.organizationId!,
      readAt: null,
    });

    sendSuccess(res, { notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/read", requireOrgMember, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id, organizationId: req.organizationId! },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!updated) throw new NotFoundError("Notification not found");
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
});

router.post("/read-all", requireOrgMember, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await Notification.updateMany(
      { userId: req.user!.id, organizationId: req.organizationId!, readAt: null },
      { $set: { readAt: new Date() } }
    );
    sendSuccess(res, { markedAllRead: true });
  } catch (err) {
    next(err);
  }
});

export default router;
