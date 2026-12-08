export {
    GROUP_SCOPABLE_PERMISSIONS,
    PERMISSION_REGISTRY,
    SPECIAL_PERMISSIONS,
    PERMISSIONS,
    PERMISSIONS_SET,
    isGroupScopablePermission,
    isPermission,
    getAllPermissions,
    type Permission,
} from "./registry";

export {
    getPermissionGroupScopes,
    getUserPermissions,
    getUserPermissionsWithScope,
    hasPermission,
    hasPermissionInAnyGroupScope,
    hasScopedPermission,
} from "./checker";

export { grantUserPermission, revokeUserPermission } from "./grant";
