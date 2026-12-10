import { Icon } from '@/components/ui/icon';
import { logoutAction } from '@/server/actions/auth';

/** App bar log-out control. Moves into the Profile tab with 1E. */
export function LogoutButton() {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-bold text-muted hover:bg-tint hover:text-ink"
      >
        <Icon name="logout" className="text-lg" />
        <span>Log out</span>
      </button>
    </form>
  );
}
