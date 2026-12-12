import { useAuthStore } from "../store/useAuthStore";
import type { OrganizationSummary } from "../types";

export function usePermissionCheck(activeOrg: OrganizationSummary | undefined) {
  const user = useAuthStore((s) => s.user);

  const can = (permission: string): boolean => {
    if (user?.isSuperAdmin) return true;
    return activeOrg?.permissions.includes(permission) ?? false;
  };

  return { can, role: activeOrg?.role ?? "VIEWER" };
}
