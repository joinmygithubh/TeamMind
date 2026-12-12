export const ORG_ROLES = [
  "SUPER_ADMIN",
  "ORG_OWNER",
  "ORG_ADMIN",
  "PROJECT_MANAGER",
  "TEAM_MEMBER",
  "VIEWER",
] as const;

export type OrgRole = (typeof ORG_ROLES)[number];

export const ROLE_RANK: Record<OrgRole, number> = {
  VIEWER: 1,
  TEAM_MEMBER: 2,
  PROJECT_MANAGER: 3,
  ORG_ADMIN: 4,
  ORG_OWNER: 5,
  SUPER_ADMIN: 6,
};

export type Permission =
  | "org:read"
  | "org:settings"
  | "org:billing"
  | "member:invite"
  | "member:manage"
  | "project:read"
  | "project:create"
  | "project:update"
  | "project:delete"
  | "task:read"
  | "task:create"
  | "task:update"
  | "task:delete"
  | "document:read"
  | "document:upload"
  | "document:manage"
  | "document:delete"
  | "discussion:read"
  | "discussion:write"
  | "ai:chat"
  | "ai:suggest_tasks"
  | "ai:confirm_tasks";

const ROLE_PERMISSIONS: Record<OrgRole, readonly Permission[]> = {
  VIEWER: [
    "org:read",
    "project:read",
    "task:read",
    "document:read",
    "discussion:read",
    "ai:chat",
  ],
  TEAM_MEMBER: [
    "org:read",
    "project:read",
    "task:read",
    "task:create",
    "task:update",
    "document:read",
    "document:upload",
    "discussion:read",
    "discussion:write",
    "ai:chat",
    "ai:suggest_tasks",
    "ai:confirm_tasks",
  ],
  PROJECT_MANAGER: [
    "org:read",
    "project:read",
    "project:create",
    "project:update",
    "task:read",
    "task:create",
    "task:update",
    "task:delete",
    "document:read",
    "document:upload",
    "document:manage",
    "discussion:read",
    "discussion:write",
    "ai:chat",
    "ai:suggest_tasks",
    "ai:confirm_tasks",
  ],
  ORG_ADMIN: [
    "org:read",
    "org:settings",
    "member:invite",
    "member:manage",
    "project:read",
    "project:create",
    "project:update",
    "project:delete",
    "task:read",
    "task:create",
    "task:update",
    "task:delete",
    "document:read",
    "document:upload",
    "document:manage",
    "document:delete",
    "discussion:read",
    "discussion:write",
    "ai:chat",
    "ai:suggest_tasks",
    "ai:confirm_tasks",
  ],
  ORG_OWNER: [
    "org:read",
    "org:settings",
    "org:billing",
    "member:invite",
    "member:manage",
    "project:read",
    "project:create",
    "project:update",
    "project:delete",
    "task:read",
    "task:create",
    "task:update",
    "task:delete",
    "document:read",
    "document:upload",
    "document:manage",
    "document:delete",
    "discussion:read",
    "discussion:write",
    "ai:chat",
    "ai:suggest_tasks",
    "ai:confirm_tasks",
  ],
  SUPER_ADMIN: [
    "org:read",
    "org:settings",
    "org:billing",
    "member:invite",
    "member:manage",
    "project:read",
    "project:create",
    "project:update",
    "project:delete",
    "task:read",
    "task:create",
    "task:update",
    "task:delete",
    "document:read",
    "document:upload",
    "document:manage",
    "document:delete",
    "discussion:read",
    "discussion:write",
    "ai:chat",
    "ai:suggest_tasks",
    "ai:confirm_tasks",
  ],
};

export function hasRolePermission(role: OrgRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function hasMinimumRole(role: OrgRole, required: OrgRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[required];
}

export function getPermissionsForRole(role: OrgRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}
