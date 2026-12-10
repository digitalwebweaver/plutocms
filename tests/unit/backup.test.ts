import { beforeAll, expect, it } from 'vitest';
import { mysqlArgs, openBackup, sealBackup } from '../../src/server/services/backup';

beforeAll(() => {
  process.env.BACKUP_ENCRYPTION_KEY = 'unit-test-backup-key-0123456789abcdef';
});

it('backups round-trip, are not readable as SQL, and reject tampering or the wrong key', () => {
  const sql = Buffer.from('CREATE TABLE members (id int);\n'.repeat(50));
  const sealed = sealBackup(sql);
  expect(sealed.includes(Buffer.from('CREATE TABLE'))).toBe(false);
  expect(openBackup(sealed).equals(sql)).toBe(true);
  const bad = Buffer.from(sealed);
  bad.writeUInt8(bad.readUInt8(bad.length - 1) ^ 1, bad.length - 1);
  expect(() => openBackup(bad)).toThrow();
  process.env.BACKUP_ENCRYPTION_KEY = 'another-key-another-key-another-key-00';
  expect(() => openBackup(sealed)).toThrow();
});

it('passes the password through the environment, not the command line', () => {
  const { database, args, env } = mysqlArgs('mysql://u%40x:p%40ss@db.local:3307/chapter');
  expect(database).toBe('chapter');
  expect(args).toEqual(['-h', 'db.local', '-P', '3307', '-u', 'u@x']);
  expect(args.join(' ')).not.toContain('p@ss');
  expect(env.MYSQL_PWD).toBe('p@ss');
});
