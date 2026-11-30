import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const cliProviders = {
  'claude-cli': {
    id: 'claude-cli',
    bin: 'claude',
    label: 'Claude (CLI)',
    profileName: 'Claude CLI',
    defaultModel: 'subscription',
  },
  'codex-cli': {
    id: 'codex-cli',
    bin: 'codex',
    label: 'Codex (CLI)',
    profileName: 'Codex CLI',
    defaultModel: 'subscription',
  },
  'gemini-cli': {
    id: 'gemini-cli',
    bin: 'gemini',
    label: 'Gemini (CLI)',
    profileName: 'Gemini CLI',
    defaultModel: 'subscription',
  },
};

const CACHE_TTL_MS = 60_000;
const binCache = new Map();

function resolveBinary(bin) {
  const cached = binCache.get(bin);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.path;

  let resolved = '';
  try {
    const isWin = process.platform === 'win32';
    const res = spawnSync(isWin ? 'where.exe' : 'which', [bin], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 5000,
    });
    if (res.status === 0 && typeof res.stdout === 'string') {
      const lines = res.stdout.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      if (isWin) {
        resolved = lines.find(p => /\.(exe|cmd|bat)$/i.test(p)) || lines[0] || '';
      } else {
        resolved = lines[0] || '';
      }
    }
  } catch {}

  binCache.set(bin, { path: resolved, at: Date.now() });
  return resolved;
}

export function clearCliCache() {
  binCache.clear();
}

export function detectCliProvider(providerId) {
  const meta = cliProviders[providerId];
  if (!meta) return { installed: false, path: '' };
  const path = resolveBinary(meta.bin);
  return { installed: Boolean(path), path };
}

function cleanOutput(text) {
  return String(text || '')
    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

function spawnCli(binPath, args, stdinText, timeoutMs) {
  return new Promise((resolve, reject) => {
    const isWin = process.platform === 'win32';
    const useCmd = isWin && /\.(cmd|bat)$/i.test(binPath);
    const command = useCmd ? (process.env.ComSpec || 'cmd.exe') : binPath;
    const finalArgs = useCmd ? ['/d', '/c', binPath, ...args] : args;

    const child = spawn(command, finalArgs, {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
    });

    let stdout = '';
    let stderr = '';
    let settled = false;
    const maxBytes = 1024 * 1024;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill('SIGTERM'); } catch {}
      setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 1500).unref();
      reject(new Error('CLI agent timed out after ' + Math.round(timeoutMs / 1000) + 's'));
    }, timeoutMs);

    child.stdout.on('data', chunk => {
      if (stdout.length < maxBytes) stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', chunk => {
      if (stderr.length < maxBytes) stderr += chunk.toString('utf8');
    });
    child.on('error', err => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', code => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stdout: cleanOutput(stdout), stderr: cleanOutput(stderr) });
    });

    try {
      child.stdin.write(stdinText);
      child.stdin.end();
    } catch {}
  });
}

function summarizeCliError(providerId, code, stderr, stdout) {
  const combined = (stderr || stdout || '').trim();
  const low = combined.toLowerCase();
  if (low.includes('not logged in') || low.includes('login') || low.includes('authenticate') || low.includes('unauthorized') || low.includes('api key')) {
    return `${providerId}: требуется вход в подписку CLI (выполните авторизацию в терминале).`;
  }
  if (low.includes('rate limit') || low.includes('quota') || low.includes('capacity')) {
    return `${providerId}: достигнут лимит подписки, попробуйте другого агента.`;
  }
  const snippet = combined
    .split('\n')
    .filter(l => {
      const t = l.trim();
      return t && !t.startsWith('WARNING:') && !t.startsWith('Warning:') && !t.startsWith('    at ') && !t.startsWith('Ripgrep ') && !t.startsWith('Skill conflict ');
    })
    .slice(-2)
    .join(' ')
    .slice(0, 180);
  return snippet ? `${providerId} (код ${code}): ${snippet}` : `${providerId} завершился с кодом ${code}`;
}

export async function runCliPrompt(providerId, { systemPrompt = '', prompt = '', model = '', timeoutMs = 90_000 } = {}) {
  const meta = cliProviders[providerId];
  if (!meta) throw new Error('Unknown CLI provider: ' + providerId);
  const { installed, path } = detectCliProvider(providerId);
  if (!installed) throw new Error(`${meta.label} не найден в PATH`);

  const safeModel = typeof model === 'string' && model.trim() && model.trim() !== 'subscription' && /^[a-zA-Z0-9_.:-]{1,120}$/.test(model.trim())
    ? model.trim()
    : '';

  const fullPrompt = [
    systemPrompt ? `SYSTEM INSTRUCTIONS:\n${systemPrompt}\n` : '',
    prompt,
  ].filter(Boolean).join('\n');

  if (providerId === 'claude-cli') {
    const args = ['-p', '--output-format', 'text', '--no-session-persistence', '--tools', ''];
    if (safeModel) args.push('--model', safeModel);
    const { code, stdout, stderr } = await spawnCli(path, args, fullPrompt, timeoutMs);
    if (code !== 0 || !stdout) {
      throw new Error(summarizeCliError(meta.label, code, stderr, stdout));
    }
    return { text: stdout, provider: providerId, model: safeModel || 'subscription' };
  }

  if (providerId === 'codex-cli') {
    const dir = mkdtempSync(join(tmpdir(), 'biz-codex-'));
    const outFile = join(dir, 'last.txt');
    try {
      const args = ['exec', '--skip-git-repo-check', '--ephemeral', '--sandbox', 'read-only', '--color', 'never', '-o', outFile];
      if (safeModel) args.push('-m', safeModel);
      args.push('-');
      const { code, stdout, stderr } = await spawnCli(path, args, fullPrompt, timeoutMs);
      let text = '';
      try { text = cleanOutput(readFileSync(outFile, 'utf8')); } catch {}
      if (!text) text = stdout;
      if (code !== 0 || !text) {
        throw new Error(summarizeCliError(meta.label, code, stderr, stdout));
      }
      return { text, provider: providerId, model: safeModel || 'subscription' };
    } finally {
      try { rmSync(dir, { recursive: true, force: true }); } catch {}
    }
  }

  // gemini-cli
  const args = ['--skip-trust', '-o', 'text', '-p', 'Answer'];
  if (safeModel) args.push('-m', safeModel);
  const { code, stdout, stderr } = await spawnCli(path, args, fullPrompt, timeoutMs);
  if (code !== 0 || !stdout) {
    throw new Error(summarizeCliError(meta.label, code, stderr, stdout));
  }
  return { text: stdout, provider: providerId, model: safeModel || 'subscription' };
}
