import { createHash, timingSafeEqual } from 'node:crypto';
import { setAdminCookie, signAdminToken } from '@/lib/jwt';
import { adminLoginSchema } from '@/lib/zod';

export async function signInSuperAdmin(credentials: unknown) {
  const parsed = adminLoginSchema.safeParse(credentials);
  if (!parsed.success) return 400;

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || !process.env.JWT_SECRET) return 503;

  const digest = (value: string) => createHash('sha256').update(value).digest();
  const validPassword = timingSafeEqual(digest(password), digest(parsed.data.password));
  if (!validPassword || parsed.data.email.toLowerCase() !== email) return 401;

  await setAdminCookie(signAdminToken(email));
  return 200;
}
