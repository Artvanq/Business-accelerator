import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const protect = {
  encrypt: '[Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($value), $null, "CurrentUser")',
  decrypt: '[Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($value), $null, "CurrentUser"))',
};

function windowsCrypt(action, value) {
  const operation = action === 'encrypt' ? '[Convert]::ToBase64String(' + protect.encrypt + ')' : protect.decrypt;
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; $value=[Console]::In.ReadToEnd(); [Console]::OutputEncoding=[Text.Encoding]::UTF8; [Console]::Write(' + operation + ')'],
  { input: value, encoding: 'utf8', windowsHide: true, timeout: 10000, stdio: ['pipe', 'pipe', 'pipe'] });
}

const portablePrefix = 'gcm1:';

function storageKey() {
  const input = process.env.BUSINESS_SECRET_KEY;
  if (!input) return undefined;
  const key = Buffer.from(input, 'base64url');
  if (key.length !== 32 || key.toString('base64url') !== input) {
    throw new Error('BUSINESS_SECRET_KEY must contain 32 random bytes in unpadded base64url format');
  }
  return key;
}

function seal(key, name, field, value) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(Buffer.from(JSON.stringify([name, field])));
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return portablePrefix + Buffer.concat([nonce, cipher.getAuthTag(), data]).toString('base64url');
}

function unseal(key, name, field, value) {
  if (!value.startsWith(portablePrefix)) return windowsCrypt('decrypt', value);
  if (!key) throw new Error('Set BUSINESS_SECRET_KEY to read keys');
  const bytes = Buffer.from(value.slice(portablePrefix.length), 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(JSON.stringify([name, field])));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
}

export function settingsStore(folder) {
  const file = new URL('settings.json', folder);
  const temporary = new URL('settings.json.tmp', folder);
  let profiles;
  try {
    profiles = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    profiles = [];
  }
  const encryptionKey = storageKey();
  for (const profile of profiles) {
    for (const [field, value] of Object.entries(profile.secrets)) {
      if (!value.startsWith(portablePrefix)) continue;
      try {
        unseal(encryptionKey, profile.name, field, value);
      } catch {
        throw new Error('BUSINESS_SECRET_KEY is missing or does not match the settings store');
      }
    }
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2), { mode: 0o600 });
    renameSync(temporary, file);
    profiles = next;
  }

  return {
    list() {
      return profiles.map(({ name, parameters, secrets }) => ({
        name, parameters, keys: Object.keys(secrets),
      }));
    },
    update(input) {
      const name = typeof input.name === 'string' ? input.name.trim() : '';
      const { parameters, updates = {}, remove = [] } = input;
      const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
      const validKey = key => typeof key === 'string' && /^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/.test(key);
      if (!name || name.length > 80 || !isObject(parameters) || !isObject(updates) ||
          !Array.isArray(remove) || !remove.every(validKey) ||
          Object.entries(updates).some(([key, value]) => !validKey(key) || typeof value !== 'string' || !value.trim() || value.length > 24000)) {
        throw new Error('Check the name, parameters, and key names');
      }
      const existing = profiles.find(profile => profile.name === name);
      const secrets = Object.assign(Object.create(null), existing?.secrets);
      for (const key of remove) delete secrets[key];
      if (!encryptionKey && process.platform !== 'win32' && Object.keys(updates).length) {
        throw new Error('On this host, set BUSINESS_SECRET_KEY before saving keys');
      }
      try {
        for (const [key, value] of Object.entries(updates)) {
          const encoded = JSON.stringify(value);
          secrets[key] = encryptionKey ? seal(encryptionKey, name, key, encoded) : windowsCrypt('encrypt', encoded);
        }
      } catch {
        throw new Error('Failed to encrypt the key. Settings were not saved.');
      }
      const profile = { name, parameters, secrets };
      const next = existing ? profiles.map(item => item === existing ? profile : item) : [...profiles, profile];
      save(next);
    },
    readSecret(name, key) {
      const values = profiles.find(profile => profile.name === name)?.secrets;
      return values && Object.hasOwn(values, key) ? JSON.parse(unseal(encryptionKey, name, key, values[key])) : undefined;
    },
    migrateToPortable() {
      if (!encryptionKey) throw new Error('Set BUSINESS_SECRET_KEY before migrating');
      let count = 0;
      const next = profiles.map(profile => ({
        ...profile,
        secrets: Object.fromEntries(Object.entries(profile.secrets).map(([field, value]) => {
          if (value.startsWith(portablePrefix)) return [field, value];
          const decoded = unseal(encryptionKey, profile.name, field, value);
          count++;
          return [field, seal(encryptionKey, profile.name, field, decoded)];
        })),
      }));
      if (count) save(next);
      return count;
    },
  };
}
