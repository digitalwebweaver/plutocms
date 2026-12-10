// Column helpers shared by every schema file. Relative imports only: drizzle-kit loads these files directly.
import { sql } from 'drizzle-orm';
import { bigint, customType, datetime, varchar } from 'drizzle-orm/mysql-core';

/** bigint unsigned auto-increment primary key. */
export const id = () => bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey();

/** Foreign key column to a bigint id. */
export const ref = (name: string) => bigint(name, { mode: 'number', unsigned: true });

/** Foreign key column to users.id (Better Auth uses string ids). */
export const userRef = (name: string) => varchar(name, { length: 36 });

/** datetime(3), stored in UTC (driver timezone 'Z'); shown in Asia/Kolkata. */
export const dt = (name: string) => datetime(name, { mode: 'date', fsp: 3 });

export const createdAt = () =>
  dt('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`);

/** Set by the app on every update (Drizzle can't express MySQL's datetime ON UPDATE). */
export const updatedAt = () =>
  dt('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`)
    .$onUpdate(() => new Date());

export const timestamps = () => ({ createdAt: createdAt(), updatedAt: updatedAt() });

/**
 * JSON column that works on MySQL 8 and MariaDB 10.4 (plan/02 § Compatibility).
 * MariaDB stores JSON as LONGTEXT, so the driver returns a string: parse it here, once.
 */
export const json = <T>(name: string) =>
  customType<{ data: T; driverData: string }>({
    dataType: () => 'json',
    toDriver: (value) => JSON.stringify(value),
    fromDriver: (value) => (typeof value === 'string' ? (JSON.parse(value) as T) : (value as T)),
  })(name);
