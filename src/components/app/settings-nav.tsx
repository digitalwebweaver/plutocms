import type { Route } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { SETTING_GROUPS } from '@/server/settings/groups';

/** Desktop: the settings groups beside the open one (requirements/11 key screens). Hidden on phones. */
export function SettingsNav({ active }: { active: string }) {
  const items = [
    ...SETTING_GROUPS.map((g) => ({
      href: `/admin/settings/${g.id}`,
      id: g.id,
      label: g.title,
      icon: g.icon,
    })),
    { href: '/admin/settings/emails', id: 'emails', label: 'Email templates', icon: 'edit' as const },
  ];
  return (
    <nav aria-label="Settings groups" className="sticky top-20 hidden self-start lg:block">
      <ul className="flex flex-col gap-0.5">
        {items.map((i) => (
          <li key={i.id}>
            <Link
              href={i.href as Route}
              aria-current={i.id === active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-chip px-3 py-2 text-[14px] font-semibold transition-colors',
                i.id === active ? 'bg-brand text-white' : 'text-ink hover:bg-surface',
              )}
            >
              <Icon name={i.icon} className={i.id === active ? 'text-white' : 'text-brand'} />
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
