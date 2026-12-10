import { getAuth } from '@/server/auth';

/**
 * Better Auth HTTP endpoints. Needed for the change-email confirmation link (/api/auth/verify-email);
 * the app's own forms use Server Actions. Every endpoint keeps the server-side rules: sign-up is
 * disabled and only active users can get a session (databaseHooks in src/server/auth).
 */
export const GET = (request: Request) => getAuth().handler(request);
export const POST = (request: Request) => getAuth().handler(request);
