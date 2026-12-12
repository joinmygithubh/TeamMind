import { emailProvider } from "../../integrations/email/emailProvider.js";
import { emitToUser } from "../../sockets/socketServer.js";
import { User } from "../users/user.model.js";
import { Notification, type NotificationType } from "./notification.model.js";

export async function createNotification(params: {
  organizationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  sendEmail?: boolean;
  metadata?: Record<string, unknown>;
}) {
  const user = await User.findById(params.userId).select("email name notificationPreferences").lean();
  if (!user) return null;

  let created = null;
  if (user.notificationPreferences?.inApp !== false) {
    created = await Notification.create({
      organizationId: params.organizationId,
      userId: params.userId,
      type: params.type,
      title: params.title,
      body: params.body,
      link: params.link,
      metadata: params.metadata,
    });

    emitToUser(params.userId, "notification:new", {
      id: created._id.toString(),
      organizationId: params.organizationId,
      type: params.type,
      title: params.title,
      body: params.body,
      link: params.link,
      createdAt: created.createdAt,
    });
  }

  if (params.sendEmail && user.notificationPreferences?.email !== false) {
    await emailProvider.sendEmail({
      to: user.email,
      subject: `[TeamMind] ${params.title}`,
      html: `<p>Hi ${user.name},</p><p>${params.body}</p>`,
    });
  }

  return created;
}
