/** Roles for role-based access control (spec §8.2). */
export const Role = {
  ADMIN: 'admin',
  USER: 'user',
} as const;

export type RoleValue = (typeof Role)[keyof typeof Role];

export const isRole = (value: unknown): value is RoleValue =>
  value === Role.ADMIN || value === Role.USER;
