import { AdminRole } from "./enums.js";

export const Permission = {
  TASK_READ: "task:read", TASK_WRITE: "task:write", TASK_ASSIGN: "task:assign", TASK_CANCEL: "task:cancel",
  USER_READ: "user:read", USER_SUSPEND: "user:suspend", HERO_READ: "hero:read", HERO_WRITE: "hero:write",
  KYC_READ: "kyc:read", KYC_DECIDE: "kyc:decide", PAYMENT_READ: "payment:read", PAYMENT_REFUND: "payment:refund",
  PAYOUT_MANAGE: "payout:manage", WALLET_ADJUST: "wallet:adjust", DISPUTE_READ: "dispute:read", DISPUTE_RESOLVE: "dispute:resolve",
  SUPPORT_MANAGE: "support:manage", PRICING_MANAGE: "pricing:manage", CATEGORY_MANAGE: "category:manage",
  NOTIFICATION_SEND: "notification:send", ANALYTICS_READ: "analytics:read", AUDIT_READ: "audit:read", ADMIN_MANAGE: "admin:manage",
} as const;
export type Permission = typeof Permission[keyof typeof Permission];
const all = Object.values(Permission);
export const ROLE_PERMISSIONS: Readonly<Record<AdminRole, readonly Permission[]>> = {
  [AdminRole.SUPER_ADMIN]: all,
  [AdminRole.OPERATIONS]: [Permission.TASK_READ, Permission.TASK_WRITE, Permission.TASK_ASSIGN, Permission.TASK_CANCEL, Permission.USER_READ, Permission.HERO_READ, Permission.HERO_WRITE, Permission.DISPUTE_READ, Permission.CATEGORY_MANAGE, Permission.NOTIFICATION_SEND],
  [AdminRole.FINANCE]: [Permission.TASK_READ, Permission.USER_READ, Permission.PAYMENT_READ, Permission.PAYMENT_REFUND, Permission.PAYOUT_MANAGE, Permission.WALLET_ADJUST, Permission.DISPUTE_READ, Permission.AUDIT_READ, Permission.ANALYTICS_READ],
  [AdminRole.SUPPORT]: [Permission.TASK_READ, Permission.USER_READ, Permission.HERO_READ, Permission.PAYMENT_READ, Permission.DISPUTE_READ, Permission.DISPUTE_RESOLVE, Permission.SUPPORT_MANAGE],
  [AdminRole.KYC]: [Permission.HERO_READ, Permission.KYC_READ, Permission.KYC_DECIDE],
  [AdminRole.ANALYTICS]: [Permission.ANALYTICS_READ],
};
export const hasPermission = (roles: readonly AdminRole[], permission: Permission): boolean => roles.some((r) => ROLE_PERMISSIONS[r].includes(permission));
