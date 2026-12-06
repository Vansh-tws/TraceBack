/**
 * Prisma include snippet to consistently load user roles and permissions.
 */
export const USER_AUTH_INCLUDE = {
  userRoles: {
    include: {
      role: {
        include: {
          rolePermissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  },
};

/**
 * Maps a Prisma User record (with nested roles/permissions) into a safe public DTO.
 * Never exposes `passwordHash`.
 */
export function serializeUser(user) {
  const roles = [];
  const permissionSet = new Set();

  for (const userRole of user.userRoles || []) {
    if (userRole.role?.code) {
      roles.push(userRole.role.code);
    }
    for (const rp of userRole.role?.rolePermissions || []) {
      if (rp.permission?.code) {
        permissionSet.add(rp.permission.code);
      }
    }
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    department: user.department,
    campusId: user.campusId,
    isActive: user.isActive,
    roles,
    permissions: Array.from(permissionSet).sort(),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
