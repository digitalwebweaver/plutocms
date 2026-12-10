import { LoginForm } from './login-form';

/**
 * Email (or mobile) + password (FR-AUTH-001). Email-code and magic-link login were removed by the owner
 * (2026-12-09, D81): one familiar way in, with "Forgot password" for the rest.
 */
export function LoginPanel({ next }: { next?: string }) {
  return <LoginForm next={next} />;
}
