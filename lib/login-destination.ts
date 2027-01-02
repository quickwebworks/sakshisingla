export function loginDestination(value: string | null) {
  return value && (['/admin', '/portal', '/dashboard', '/client'].includes(value) ||
    /^\/checkout\/[a-z0-9-]+$/.test(value)) ? value : '/portal';
}

export function clientDestination(value: string | null) {
  const path = loginDestination(value);
  return path === '/client' || path.startsWith('/checkout/') ? path : '/portal';
}

export function clientAuthLink(path: '/login' | '/signup', destination: string) {
  return destination === '/portal' ? path : path + '?next=' + encodeURIComponent(destination);
}

export function authCallbackUrl(origin: string, destination: string) {
  const callback = new URL('/auth/callback', origin);
  if (destination !== '/portal') callback.searchParams.set('next', destination);
  return callback.toString();
}
