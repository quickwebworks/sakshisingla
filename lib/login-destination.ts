export function loginDestination(value: string | null) {
  return value && (['/admin', '/portal', '/dashboard', '/client'].includes(value) ||
    /^\/checkout\/[a-z0-9-]+$/.test(value)) ? value : '/portal';
}
