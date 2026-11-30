import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { settingsStore } from './settings.mjs';

const folder = process.env.BUSINESS_DATA_DIR
  ? pathToFileURL(resolve(process.env.BUSINESS_DATA_DIR) + sep)
  : new URL('./data/', import.meta.url);

try {
  const count = settingsStore(folder).migrateToPortable();
  console.log('Keys re-encrypted: ' + count);
} catch {
  console.error('Key migration failed. Check BUSINESS_SECRET_KEY and run the command under the original Windows user account.');
  process.exitCode = 1;
}
