import { eq } from 'drizzle-orm';
import type { Db } from '@/db';
import { settings } from '@/db/schema';
import { dbScope, getRedis, maintenanceKey } from '@/lib/redis';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { audit } from '@/server/services/audit';
import { settingDefaults, type SettingGroup } from './defaults';

type Widen<T> = T extends number ? number : T extends string ? string : T extends boolean ? boolean : T;
export type GroupValues<G extends SettingGroup> = {
  [K in keyof (typeof settingDefaults)[G]]: Widen<(typeof settingDefaults)[G][K]>;
};

/**
 * Settings (FR-SET): each chapter's rows are cached in Redis as one map and dropped on every change (6A).
 * Redis only speeds things up: if it is slow or down, reads go to the database.
 */
const TTL_SECONDS = 3600;
const cacheKey = (chapterId: number) => `settings:${dbScope()}:${chapterId}`;

/**
 * Redis with a 300 ms ceiling. Reads skip a Redis that isn't connected (the database answers instead).
 * Writes are queued even while connecting, so a cache drop is never lost to a cold connection.
 */
async function redisTry<T>(
  fn: (r: ReturnType<typeof getRedis>) => Promise<T>,
  write = false,
): Promise<T | undefined> {
  try {
    const r = getRedis();
    if (r.status === 'end' || (!write && r.status !== 'ready')) return undefined;
    return await Promise.race([
      fn(r),
      new Promise<undefined>((res) => setTimeout(() => res(undefined), 300)),
    ]);
  } catch {
    return undefined;
  }
}

async function allSettings(db: Db, chapterId: number): Promise<Record<string, unknown>> {
  const cached = await redisTry((r) => r.get(cacheKey(chapterId)));
  if (cached) return JSON.parse(cached) as Record<string, unknown>;
  const rows = await db
    .select({ group: settings.group, key: settings.key, value: settings.value })
    .from(settings)
    .where(eq(settings.chapterId, chapterId));
  const map = Object.fromEntries(rows.map((r) => [`${r.group}.${r.key}`, r.value]));
  await redisTry((r) => r.set(cacheKey(chapterId), JSON.stringify(map), 'EX', TTL_SECONDS));
  return map;
}

/** Drop the cache after settings rows are written outside writeSettings (seeds, tests). */
export async function invalidateSettings(chapterId: number) {
  await redisTry((r) => r.del(cacheKey(chapterId)), true);
}

/** One setting with its default (FR-SET). */
export async function getSetting<G extends SettingGroup, K extends keyof (typeof settingDefaults)[G]>(
  db: Db,
  chapterId: number,
  group: G,
  key: K,
): Promise<Widen<(typeof settingDefaults)[G][K]>> {
  const map = await allSettings(db, chapterId);
  return (map[`${group}.${String(key)}`] ?? settingDefaults[group][key]) as Widen<
    (typeof settingDefaults)[G][K]
  >;
}

/** A whole group with defaults filled in. */
export async function getGroup<G extends SettingGroup>(
  db: Db,
  chapterId: number,
  group: G,
): Promise<GroupValues<G>> {
  const map = await allSettings(db, chapterId);
  const defaults = settingDefaults[group] as Record<string, unknown>;
  return Object.fromEntries(
    Object.keys(defaults).map((k) => [k, map[`${group}.${k}`] ?? defaults[k]]),
  ) as GroupValues<G>;
}

/**
 * Write the changed values of one group (Super Admin only), one audit row per changed key with before and
 * after (FR-SET-013). Keys in `mask` (secrets) are logged as "••••••". Returns the keys that changed.
 * Validation is the caller's job: services/settings-admin.ts has a Zod schema per group.
 */
export async function writeSettings<G extends SettingGroup>(
  db: Db,
  actor: Actor | null,
  group: G,
  values: Partial<GroupValues<G>>,
  mask: string[] = [],
): Promise<string[]> {
  const me = await requirePermission(db, actor, 'settings.manage');
  const current = (await getGroup(db, me.chapterId, group)) as Record<string, unknown>;
  const changed = Object.entries(values as Record<string, unknown>).filter(
    ([k, v]) => v !== undefined && JSON.stringify(v) !== JSON.stringify(current[k]),
  );
  for (const [key, value] of changed) {
    await db
      .insert(settings)
      .values({ chapterId: me.chapterId, group, key, value, updatedBy: me.userId })
      .onDuplicateKeyUpdate({ set: { value, updatedBy: me.userId } });
    const hide = (v: unknown) => (mask.includes(key) ? (v ? '••••••' : '') : v);
    await audit(db, {
      chapterId: me.chapterId,
      actorUserId: me.userId,
      action: 'settings.changed',
      targetType: 'setting',
      targetId: `${group}.${key}`,
      before: { value: hide(current[key]) },
      after: { value: hide(value) },
    });
  }
  if (changed.length) await settingRowsChanged(db, me.chapterId);
  return changed.map(([k]) => k);
}

/** Change one setting (the /admin 2FA switch, tests). */
export async function setSetting<G extends SettingGroup, K extends keyof (typeof settingDefaults)[G]>(
  db: Db,
  actor: Actor | null,
  group: G,
  key: K,
  value: Widen<(typeof settingDefaults)[G][K]>,
) {
  await writeSettings(db, actor, group, { [key]: value } as unknown as Partial<GroupValues<G>>);
}

/** After any write: drop the cache and mirror maintenance mode into the key the middleware reads. */
export async function settingRowsChanged(db: Db, chapterId: number) {
  await invalidateSettings(chapterId);
  const on = await getSetting(db, chapterId, 'data', 'maintenanceMode');
  const message = await getSetting(db, chapterId, 'data', 'maintenanceMessage');
  await redisTry<unknown>(
    (r) => (on ? r.set(maintenanceKey(), message || ' ') : r.del(maintenanceKey())),
    true,
  );
}
