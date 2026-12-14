import { getAuth } from '@/server/auth';

/**
 * Better Auth HTTP endpoints. Needed for the change-email confirmation link (/api/auth/verify-email);
 * the app's own forms use Server Actions. Every endpoint keeps the server-side rules: sign-up is
 * disabled and only active users can get a session (databaseHooks in src/server/auth).
 * Email-code login is reachable only through its Server Actions, which add rate limits and invite activation.
 */
const actionOnly = (request: Request) => /email-otp/.test(new URL(request.url).pathname);

export const GET = (request: Request) =>
  actionOnly(request) ? new Response(null, { status: 404 }) : getAuth().handler(request);
export const POST = (request: Request) =>
  actionOnly(request) ? new Response(null, { status: 404 }) : getAuth().handler(request);
