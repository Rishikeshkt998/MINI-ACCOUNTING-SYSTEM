export interface TenantContext {
  companyId: string;
  branchId: string;
  userId: string;
  roleId: string;
  roleName: string;
}

declare global {
  namespace Express {
    interface Request {
      ctx?: TenantContext;
    }
  }
}
