import { useMe } from '@/lib/api/hooks/use-me';

const PLATFORM_BYPASS_ROLES = new Set(['Superadmin', 'ITSupport']);

export function usePartnerPermissions() {
  const { data, isLoading } = useMe();
  const user = data?.user;

  const hasPermission = (permission: string) =>
    Boolean(
      user &&
        (user.roles?.some((role) => PLATFORM_BYPASS_ROLES.has(role)) ||
          user.permissions?.includes(permission)),
    );

  return { hasPermission, isLoading };
}
