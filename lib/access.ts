export const roles = ['owner','manager','attendant','cashier','inventory','accountant','payroll','auditor'] as const;
export const permissions = {
  setup: ['owner'], prices: ['owner','manager'], shift: ['owner','manager','attendant','cashier'],
  close: ['owner','manager'], sale: ['owner','manager','attendant','cashier'],
  delivery: ['owner','manager','inventory'], finance: ['owner','accountant'],
  collection: ['owner','manager','cashier','accountant'], payroll: ['owner','payroll'],
  compliance: ['owner','manager','inventory'], reports: ['owner','manager','accountant','auditor'],
} as const;
export type Permission = keyof typeof permissions;
export const allowed = (userRoles: string[], permission: Permission) =>
  permissions[permission].some(role => userRoles.includes(role));
