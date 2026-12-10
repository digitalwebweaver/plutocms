/**
 * Integration test database: <DATABASE_URL db>_test, dropped, recreated (utf8mb4_unicode_ci)
 * and migrated from drizzle/ on every run, so tests prove the real migrations work.
 */
import { existsSync } from 'node:fs';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import mysql from 'mysql2/promise';
import { forgetDatabase } from '../../src/lib/redis';
import type { TestProject } from 'vitest/node';
import { createDb } from '../../src/db';

declare module 'vitest' {
  export interface ProvidedContext {
    dbUrl: string;
  }
}

export default async function setup(project: TestProject) {
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const base = process.env.DATABASE_URL_TEST ?? process.env.DATABASE_URL;
  if (!base) throw new Error('DATABASE_URL is not set');
  const url = new URL(base);
  const name = process.env.DATABASE_URL_TEST ? url.pathname.slice(1) : `${url.pathname.slice(1)}_test`;
  url.pathname = `/${name}`;

  const server = new URL(url);
  server.pathname = '/';
  const conn = await mysql.createConnection(server.toString());
  await conn.query(`DROP DATABASE IF EXISTS \`${name}\``);
  await conn.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.end();
  await forgetDatabase(name); // cached settings of the old database

  const db = createDb(url.toString());
  await migrate(db, { migrationsFolder: 'drizzle' });
  await db.$client.end();

  project.provide('dbUrl', url.toString());
  // Code that reads env itself (getDb, getAuth) must use the test database too.
  process.env.DATABASE_URL = url.toString();
}
