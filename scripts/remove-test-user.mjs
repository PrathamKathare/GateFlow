// Deletes one throwaway account (and everything it owns) from the local database.
// Refuses any address outside example.test.
// Usage: node scripts/remove-test-user.mjs <email>
import { execFileSync } from 'node:child_process';

const [email = ''] = process.argv.slice(2);
if (!/^[a-z0-9+.-]+@example\.test$/.test(email)) {
  console.error('Only addresses ending in @example.test can be removed.');
  process.exit(1);
}
const sql = `DELETE FROM users WHERE email = '${email}'`;
console.log(
  execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'postgres',
      'sh',
      '-c',
      `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "${sql}"`,
    ],
    { encoding: 'utf8' },
  ),
);
