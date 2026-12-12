import type { OrgRole } from "../modules/organizations/organization.types.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        name: string;
        isSuperAdmin: boolean;
        sessionId: string;
      };
      organizationId?: string;
      orgRole?: OrgRole;
    }
  }
}

export {};
