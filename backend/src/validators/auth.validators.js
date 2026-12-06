import { z } from 'zod';
import { env } from '../config/env.js';
import { ROLES, SELF_REGISTER_ROLES } from '../constants/rbac.js';

const DOMAIN = env.INSTITUTION_EMAIL_DOMAIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const STUDENT_EMAIL_REGEX = new RegExp(`^\\d{2}[a-z]{3,}@${DOMAIN}$`);
export const INSTITUTION_EMAIL_REGEX = new RegExp(`^[a-z0-9][a-z0-9._-]*@${DOMAIN}$`);

export function isValidStudentEmail(email) {
  return STUDENT_EMAIL_REGEX.test(String(email || '').trim().toLowerCase());
}

export function isValidInstitutionEmail(email) {
  return INSTITUTION_EMAIL_REGEX.test(String(email || '').trim().toLowerCase());
}

export const registerSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email(`Valid @${env.INSTITUTION_EMAIL_DOMAIN} institutional email is required`)
      .refine(
        (email) => isValidInstitutionEmail(email),
        `Only @${env.INSTITUTION_EMAIL_DOMAIN} university emails are permitted`
      ),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password cannot exceed 128 characters'),
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    role: z.enum(SELF_REGISTER_ROLES).default(ROLES.STUDENT),
    department: z.string().trim().max(120).optional().nullable(),
    campusId: z.string().trim().max(64).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.role === ROLES.STUDENT && !isValidStudentEmail(data.email)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['email'],
        message: `Student email must follow <batch><surname><initial>@${env.INSTITUTION_EMAIL_DOMAIN} (e.g., 24rautv@${env.INSTITUTION_EMAIL_DOMAIN})`,
      });
    }
  });

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Valid university email is required')
    .refine(
      (email) => isValidInstitutionEmail(email),
      `Only @${env.INSTITUTION_EMAIL_DOMAIN} university emails are permitted`
    ),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  department: z.string().trim().max(120).optional().nullable(),
  campusId: z.string().trim().max(64).optional().nullable(),
});

const ALL_ROLE_CODES = Object.values(ROLES);

export const updateUserRolesSchema = z.object({
  roles: z
    .array(z.enum(ALL_ROLE_CODES))
    .min(1, 'User must have at least one assigned role'),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});
