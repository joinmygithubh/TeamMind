export type OrgRole =
  | "SUPER_ADMIN"
  | "ORG_OWNER"
  | "ORG_ADMIN"
  | "PROJECT_MANAGER"
  | "TEAM_MEMBER"
  | "VIEWER";

export type TaskStatus = "BACKLOG" | "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "COMPLETED";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified?: boolean;
  avatarUrl?: string;
  isSuperAdmin?: boolean;
  notificationPreferences?: {
    inApp: boolean;
    email: boolean;
    taskAssigned: boolean;
    mentions: boolean;
    documentIndexed: boolean;
  };
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  description?: string;
  plan: "FREE" | "PRO" | "BUSINESS";
  subscriptionStatus?: string;
  aiRequestsThisMonth?: number;
  storageUsedBytes?: number;
  settings?: {
    allowMemberInvites: boolean;
    defaultProjectVisibility: "ORG" | "PRIVATE";
  };
  role: OrgRole;
  permissions: string[];
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  status: "PLANNING" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "ARCHIVED";
  priority: TaskPriority;
  progress: number;
  deadline?: string;
  taskCount?: number;
  completedTaskCount?: number;
  managerId?: { _id: string; name: string; email: string } | string;
}

export interface TaskItem {
  id: string;
  projectId: { _id: string; name: string } | string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string;
  labels: string[];
  aiGenerated: boolean;
  assigneeIds: Array<{ _id: string; name: string; email: string }>;
  comments?: Array<{
    _id: string;
    body: string;
    createdAt: string;
    authorId: { _id: string; name: string };
  }>;
  history?: Array<{
    action: string;
    field?: string;
    oldValue?: string;
    newValue?: string;
    createdAt: string;
  }>;
}

export interface DocumentItem {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  folder: string;
  status: "UPLOADED" | "PROCESSING" | "INDEXED" | "FAILED";
  chunkCount: number;
  accessLevel: "ORG" | "PROJECT" | "RESTRICTED";
  extractedText?: string;
  projectId?: { _id: string; name: string } | string;
  uploadedById?: { _id: string; name: string; email: string };
  createdAt: string;
}

export interface DiscussionItem {
  id: string;
  channel: string;
  body: string;
  createdAt: string;
  authorId: { _id: string; name: string; email: string };
  projectId?: { _id: string; name: string };
}

export interface NotificationItem {
  _id: string;
  type: string;
  title: string;
  body: string;
  link?: string;
  readAt?: string;
  createdAt: string;
}

export interface AiCitation {
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  score: number;
  excerpt: string;
}

export interface AiSuggestedTask {
  title: string;
  description: string;
  priority: TaskPriority;
  suggestedDueDate?: string;
}
