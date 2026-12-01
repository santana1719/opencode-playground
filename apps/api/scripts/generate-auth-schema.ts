// Generates apps/api/db/002_auth.sql from the current Better Auth options.
// Uses Kysely's DummyDriver so generation never connects to a database.

import { writeFileSync } from 'node:fs';
import {
  DummyDriver,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
} from 'kysely';
import { getMigrations } from 'better-auth/db/migration';
import { createAuthOptions } from '../src/auth-config.ts';
import { createNoOpEmailSender } from '../src/email.ts';

const database = {
  db: new Kysely({
    dialect: {
      createAdapter: () => new PostgresAdapter(),
      createDriver: () => new DummyDriver(),
      createQueryCompiler: () => new PostgresQueryCompiler(),
      createIntrospector: (db) => new PostgresIntrospector(db),
    },
  }),
  type: 'postgres' as const,
};

const options = createAuthOptions({
  database,
  secret: 'unstuck-schema-generation-secret-00000001',
  baseURL: 'https://unstuck-app.online',
  emailSender: createNoOpEmailSender(),
  rateLimitEnabled: true,
  secureCookies: true,
});

const migrations = await getMigrations(options, { throwOnUnsafe: false });
const sql = await migrations.compileMigrations();

writeFileSync(new URL('../db/002_auth.sql', import.meta.url), sql, 'utf8');
console.log(sql.split('\n').length, 'lines written to apps/api/db/002_auth.sql');
if (migrations.unsafeChanges.length > 0 || migrations.schemaProblems.length > 0) {
  console.log({ unsafeChanges: migrations.unsafeChanges, schemaProblems: migrations.schemaProblems });
}
