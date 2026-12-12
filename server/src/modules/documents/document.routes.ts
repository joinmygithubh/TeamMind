import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { storageProvider } from "../../integrations/storage/storageProvider.js";
import { enqueueDocumentProcessing } from "../../jobs/queues.js";
import { authenticate } from "../../middleware/auth.js";
import { requireOrgMember, requirePermission } from "../../middleware/rbac.js";
import { validateRequest } from "../../middleware/validate.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { ForbiddenError, NotFoundError, PlanLimitError, ValidationError } from "../../utils/errors.js";
import { ActivityLog, Organization } from "../organizations/organization.model.js";
import { PLAN_LIMITS } from "../subscriptions/subscription.constants.js";
import { Subscription } from "../subscriptions/subscription.model.js";
import { DOC_ACCESS_LEVELS, DocumentChunk, DocumentModel, type IDocumentRecord } from "./document.model.js";

const router = Router();
router.use(authenticate, requireOrgMember);

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/csv",
  "text/markdown",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        new ValidationError(
          `Unsupported file type '${file.mimetype}'. Allowed: PDF, DOCX, TXT, CSV, MD, PNG, JPEG, WEBP.`
        )
      );
      return;
    }
    cb(null, true);
  },
});

function canAccessDocument(doc: Pick<IDocumentRecord, "accessLevel" | "allowedUserIds" | "uploadedById">, userId: string, role: string): boolean {
  if (doc.accessLevel !== "RESTRICTED") return true;
  if (["SUPER_ADMIN", "ORG_OWNER", "ORG_ADMIN"].includes(role)) return true;
  if (doc.uploadedById.toString() === userId) return true;
  return doc.allowedUserIds.some((id) => id.toString() === userId);
}

const updateDocSchema = z.object({
  title: z.string().min(1).max(180).optional(),
  folder: z.string().min(1).max(100).optional(),
  accessLevel: z.enum(DOC_ACCESS_LEVELS).optional(),
  allowedUserIds: z.array(z.string()).optional(),
});

const createTextDocSchema = z.object({
  title: z.string().min(2).max(180),
  content: z.string().min(10).max(200_000),
  folder: z.string().default("Root"),
  projectId: z.string().optional(),
  accessLevel: z.enum(DOC_ACCESS_LEVELS).default("ORG"),
  allowedUserIds: z.array(z.string()).optional(),
});

router.get("/", requirePermission("document:read"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = { organizationId: req.organizationId! };
    if (typeof req.query.folder === "string" && req.query.folder) {
      filter.folder = req.query.folder;
    }
    if (typeof req.query.projectId === "string" && req.query.projectId) {
      filter.projectId = req.query.projectId;
    }
    if (typeof req.query.q === "string" && req.query.q.trim()) {
      const regex = new RegExp(req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ title: regex }, { fileName: regex }, { extractedText: regex }];
    }

    const docs = await DocumentModel.find(filter)
      .populate("uploadedById", "name email")
      .populate("projectId", "name")
      .sort({ createdAt: -1 })
      .lean();

    const accessible = docs.filter((d) => canAccessDocument(d, req.user!.id, req.orgRole!));
    sendSuccess(
      res,
      accessible.map((d) => ({ ...d, id: d._id.toString() }))
    );
  } catch (err) {
    next(err);
  }
});

router.post(
  "/upload",
  requirePermission("document:upload"),
  upload.single("file"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new ValidationError("Document file is required");
      }

      const org = await Organization.findById(req.organizationId!);
      if (!org) throw new NotFoundError("Organization not found");

      const sub = await Subscription.findOne({ organizationId: req.organizationId! });
      const plan = sub?.plan ?? org.plan;
      const maxStorage = PLAN_LIMITS[plan].maxStorageBytes;
      const currentStorage = sub?.storageUsedBytes ?? 0;
      if (currentStorage + req.file.size > maxStorage) {
        throw new PlanLimitError(`Storage limit reached for ${plan} plan.`);
      }

      const storageKey = `${req.organizationId!}/${uuidv4()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const stored = await storageProvider.upload({
        key: storageKey,
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
      });

      const doc = await DocumentModel.create({
        organizationId: req.organizationId!,
        projectId: req.body.projectId || undefined,
        folder: req.body.folder || "Root",
        title: req.body.title || req.file.originalname,
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        storageKey: stored.storageKey,
        storageProvider: stored.provider,
        status: "UPLOADED",
        accessLevel: req.body.accessLevel || "ORG",
        allowedUserIds: req.body.allowedUserIds ? JSON.parse(req.body.allowedUserIds) : [],
        uploadedById: req.user!.id,
      });

      await Subscription.updateOne(
        { organizationId: req.organizationId! },
        { $inc: { storageUsedBytes: req.file.size }, $setOnInsert: { plan: org.plan, status: "ACTIVE" } },
        { upsert: true }
      );

      await ActivityLog.create({
        organizationId: req.organizationId!,
        actorId: req.user!.id,
        action: "DOCUMENT_UPLOADED",
        targetType: "Document",
        targetId: doc._id.toString(),
        metadata: { title: doc.title, sizeBytes: doc.sizeBytes },
      });

      await enqueueDocumentProcessing({
        documentId: doc._id.toString(),
        organizationId: req.organizationId!,
      });

      sendSuccess(res, { ...doc.toObject(), id: doc._id.toString() }, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/text",
  requirePermission("document:upload"),
  validateRequest({ body: createTextDocSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const buffer = Buffer.from(req.body.content, "utf-8");
      const storageKey = `${req.organizationId!}/${uuidv4()}-${req.body.title.replace(/[^a-zA-Z0-9._-]/g, "_")}.txt`;
      const stored = await storageProvider.upload({
        key: storageKey,
        buffer,
        mimeType: "text/plain",
      });

      const doc = await DocumentModel.create({
        organizationId: req.organizationId!,
        projectId: req.body.projectId || undefined,
        folder: req.body.folder,
        title: req.body.title,
        fileName: `${req.body.title}.txt`,
        mimeType: "text/plain",
        sizeBytes: buffer.length,
        storageKey: stored.storageKey,
        storageProvider: stored.provider,
        extractedText: req.body.content,
        status: "UPLOADED",
        accessLevel: req.body.accessLevel,
        allowedUserIds: req.body.allowedUserIds ?? [],
        uploadedById: req.user!.id,
      });

      await enqueueDocumentProcessing({
        documentId: doc._id.toString(),
        organizationId: req.organizationId!,
      });

      sendSuccess(res, { ...doc.toObject(), id: doc._id.toString() }, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.get("/:documentId/download", requirePermission("document:read"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await DocumentModel.findOne({
      _id: req.params.documentId,
      organizationId: req.organizationId!,
    }).lean();
    if (!doc) throw new NotFoundError("Document not found");
    if (!canAccessDocument(doc, req.user!.id, req.orgRole!)) {
      throw new ForbiddenError("You do not have permission to access this restricted document");
    }

    const buffer = await storageProvider.getBuffer(doc.storageKey);
    res.setHeader("Content-Type", doc.mimeType);
    res.setHeader(
      "Content-Disposition",
      `${req.query.preview === "true" ? "inline" : "attachment"}; filename="${doc.fileName}"`
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

router.patch(
  "/:documentId",
  requirePermission("document:manage"),
  validateRequest({ body: updateDocSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await DocumentModel.findOne({
        _id: req.params.documentId,
        organizationId: req.organizationId!,
      });
      if (!doc) throw new NotFoundError("Document not found");

      if (req.body.title) doc.title = req.body.title;
      if (req.body.folder) doc.folder = req.body.folder;
      if (req.body.accessLevel) doc.accessLevel = req.body.accessLevel;
      if (req.body.allowedUserIds) doc.allowedUserIds = req.body.allowedUserIds;
      await doc.save();

      if (req.body.accessLevel || req.body.allowedUserIds || req.body.title) {
        await DocumentChunk.updateMany(
          { organizationId: req.organizationId!, documentId: doc._id },
          {
            $set: {
              documentTitle: doc.title,
              accessLevel: doc.accessLevel,
              allowedUserIds: doc.allowedUserIds,
            },
          }
        );
      }

      sendSuccess(res, { ...doc.toObject(), id: doc._id.toString() });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  "/:documentId",
  requirePermission("document:delete"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await DocumentModel.findOneAndDelete({
        _id: req.params.documentId,
        organizationId: req.organizationId!,
      });
      if (!doc) throw new NotFoundError("Document not found");

      await DocumentChunk.deleteMany({ organizationId: req.organizationId!, documentId: doc._id });
      await storageProvider.delete(doc.storageKey);
      await Subscription.updateOne(
        { organizationId: req.organizationId! },
        { $inc: { storageUsedBytes: -doc.sizeBytes } }
      );

      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
