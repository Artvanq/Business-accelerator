import { publishText, telegramDestination } from './telegram.mjs';

export const channelOrder = ['telegram', 'linkedin', 'facebook', 'instagram', 'x'];

export const socialChannels = {
  telegram: {
    id: 'telegram',
    label: 'Telegram',
    profileName: 'Telegram',
    maxLength: 4096,
    requiresImage: false,
    setupHint: 'Profile "Telegram": parameter chat_id, key BOT_TOKEN.',
  },
  linkedin: {
    id: 'linkedin',
    label: 'LinkedIn',
    profileName: 'LinkedIn',
    maxLength: 3000,
    requiresImage: false,
    setupHint: 'Profile "LinkedIn": parameter author_urn (urn:li:organization:... or urn:li:person:...), key ACCESS_TOKEN.',
  },
  facebook: {
    id: 'facebook',
    label: 'Facebook',
    profileName: 'Facebook',
    maxLength: 63206,
    requiresImage: false,
    setupHint: 'Profile "Facebook": parameter page_id, key PAGE_TOKEN.',
  },
  instagram: {
    id: 'instagram',
    label: 'Instagram',
    profileName: 'Instagram',
    maxLength: 2200,
    requiresImage: true,
    setupHint: 'Profile "Instagram": parameter ig_user_id, key ACCESS_TOKEN (requires a public image URL).',
  },
  x: {
    id: 'x',
    label: 'X',
    profileName: 'X',
    maxLength: 280,
    requiresImage: false,
    setupHint: 'Profile "X": optional parameter handle, key ACCESS_TOKEN (OAuth 2.0 user token with tweet.write).',
  },
};

function readSecretSafe(settings, profileName, keyName) {
  try {
    const value = settings.readSecret(profileName, keyName)?.trim();
    return typeof value === 'string' && value ? value : '';
  } catch {
    return '';
  }
}

function profileFor(settings, name) {
  return settings.list().find(item => item.name === name);
}

function trimmedParam(profile, key) {
  const value = profile?.parameters?.[key];
  return typeof value === 'string' ? value.trim() : Number.isSafeInteger(value) ? String(value) : '';
}

export function readChannelConfig(settings, channelId, includeSecret = false) {
  const meta = socialChannels[channelId];
  if (!meta) return null;
  if (channelId === 'telegram') {
    const destination = telegramDestination(settings);
    if (!destination) return { configured: false, destination: '' };
    if (!includeSecret) return { configured: true, destination };
    const token = readSecretSafe(settings, 'Telegram', 'BOT_TOKEN');
    if (!/^[0-9]+:[A-Za-z0-9_-]+$/.test(token)) return { configured: false, destination: '' };
    return { configured: true, destination, token };
  }
  const profile = profileFor(settings, meta.profileName);
  if (!profile) return { configured: false, destination: '' };
  if (channelId === 'linkedin') {
    const authorUrn = trimmedParam(profile, 'author_urn');
    const apiVersion = trimmedParam(profile, 'api_version') || '202502';
    if (!/^urn:li:(person|organization):[A-Za-z0-9_-]{1,64}$/.test(authorUrn) || !profile.keys.includes('ACCESS_TOKEN')) {
      return { configured: false, destination: '' };
    }
    if (!includeSecret) return { configured: true, destination: authorUrn };
    const token = readSecretSafe(settings, 'LinkedIn', 'ACCESS_TOKEN');
    return token ? { configured: true, destination: authorUrn, authorUrn, apiVersion, token } : { configured: false, destination: '' };
  }
  if (channelId === 'facebook') {
    const pageId = trimmedParam(profile, 'page_id');
    if (!/^[0-9]{4,32}$/.test(pageId) || !profile.keys.includes('PAGE_TOKEN')) {
      return { configured: false, destination: '' };
    }
    const destination = 'Page ' + pageId;
    if (!includeSecret) return { configured: true, destination };
    const token = readSecretSafe(settings, 'Facebook', 'PAGE_TOKEN');
    return token ? { configured: true, destination, pageId, token } : { configured: false, destination: '' };
  }
  if (channelId === 'instagram') {
    const igUserId = trimmedParam(profile, 'ig_user_id');
    if (!/^[0-9]{4,32}$/.test(igUserId) || !profile.keys.includes('ACCESS_TOKEN')) {
      return { configured: false, destination: '' };
    }
    const destination = 'IG ' + igUserId;
    if (!includeSecret) return { configured: true, destination };
    const token = readSecretSafe(settings, 'Instagram', 'ACCESS_TOKEN');
    return token ? { configured: true, destination, igUserId, token } : { configured: false, destination: '' };
  }
  if (channelId === 'x') {
    if (!profile.keys.includes('ACCESS_TOKEN')) return { configured: false, destination: '' };
    const rawHandle = trimmedParam(profile, 'handle').replace(/^@/, '');
    const handle = /^[A-Za-z0-9_]{1,15}$/.test(rawHandle) ? rawHandle : '';
    const destination = handle ? '@' + handle : 'X account';
    if (!includeSecret) return { configured: true, destination };
    const token = readSecretSafe(settings, 'X', 'ACCESS_TOKEN');
    return token ? { configured: true, destination, handle, token } : { configured: false, destination: '' };
  }
  return { configured: false, destination: '' };
}

export function listSocialChannels(settings) {
  return channelOrder.map(id => {
    const meta = socialChannels[id];
    const config = readChannelConfig(settings, id, false);
    return {
      id: meta.id,
      label: meta.label,
      profileName: meta.profileName,
      maxLength: meta.maxLength,
      requiresImage: meta.requiresImage,
      setupHint: meta.setupHint,
      configured: Boolean(config?.configured),
      destination: config?.destination ?? '',
    };
  });
}

export function normalizeImageUrl(value) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new Error('Image URL must be a string');
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length > 2000) throw new Error('Image URL is too long');
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Image URL must be a valid HTTP or HTTPS address');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Image URL must use HTTP or HTTPS');
  }
  return parsed.href;
}

export function validatePost(channelId, text, imageUrl = '') {
  const meta = socialChannels[channelId];
  if (!meta) return 'Unknown social channel';
  if (typeof text !== 'string' || !text.trim()) return meta.label + ' requires non-empty text';
  const length = [...text].length;
  if (length > meta.maxLength) {
    return meta.label + ' accepts up to ' + meta.maxLength + ' characters (current: ' + length + ')';
  }
  if (meta.requiresImage && !imageUrl) {
    return meta.label + ' requires a public HTTP/HTTPS image URL';
  }
  return null;
}

function rejectedError(data, fallback) {
  const message = data?.error?.message || data?.detail || data?.message || data?.title || fallback;
  return typeof message === 'string' ? message.slice(0, 240) : fallback;
}

async function publishLinkedIn(config, text) {
  try {
    const response = await fetch('https://api.linkedin.com/rest/posts', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: 'Bearer ' + config.token,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
        'LinkedIn-Version': config.apiVersion,
      },
      body: JSON.stringify({
        author: config.authorUrn,
        commentary: text,
        visibility: 'PUBLIC',
        distribution: {
          feedDistribution: 'MAIN_FEED',
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: 'PUBLISHED',
        isReshareDisabledByAuthor: false,
      }),
    });
    const data = await response.json().catch(() => ({}));
    const postId = response.headers.get('x-restli-id') || data?.id;
    if (response.ok && typeof postId === 'string' && postId) {
      return {
        state: 'published',
        postId,
        postUrl: 'https://www.linkedin.com/feed/update/' + encodeURIComponent(postId),
      };
    }
    if ([400, 401, 403, 404, 422, 429].includes(response.status)) {
      return { state: 'rejected', code: response.status, error: rejectedError(data, 'LinkedIn rejected the post') };
    }
  } catch {
    // Transport error or timeout: delivery is unconfirmed.
  }
  return { state: 'unknown' };
}

async function publishFacebook(config, text, imageUrl) {
  try {
    const endpoint = imageUrl
      ? 'https://graph.facebook.com/v22.0/' + encodeURIComponent(config.pageId) + '/photos'
      : 'https://graph.facebook.com/v22.0/' + encodeURIComponent(config.pageId) + '/feed';
    const payload = imageUrl
      ? { url: imageUrl, caption: text, access_token: config.token }
      : { message: text, access_token: config.token };
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    const postId = data?.post_id || data?.id;
    if (response.ok && typeof postId === 'string' && postId) {
      return {
        state: 'published',
        postId,
        postUrl: 'https://www.facebook.com/' + encodeURIComponent(postId),
      };
    }
    if ([400, 401, 403, 404, 429].includes(response.status)) {
      return { state: 'rejected', code: response.status, error: rejectedError(data, 'Facebook rejected the post') };
    }
  } catch {
    // Transport error or timeout: delivery is unconfirmed.
  }
  return { state: 'unknown' };
}

async function publishInstagram(config, text, imageUrl) {
  if (!imageUrl) {
    return { state: 'rejected', code: 400, error: 'Instagram requires a public image URL' };
  }
  let creationId;
  try {
    const createResponse = await fetch(
      'https://graph.facebook.com/v22.0/' + encodeURIComponent(config.igUserId) + '/media',
      {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_url: imageUrl, caption: text, access_token: config.token }),
      },
    );
    const createData = await createResponse.json().catch(() => ({}));
    if (createResponse.ok && typeof createData?.id === 'string' && createData.id) {
      creationId = createData.id;
    } else if ([400, 401, 403, 404, 429].includes(createResponse.status)) {
      return { state: 'rejected', code: createResponse.status, error: rejectedError(createData, 'Instagram rejected the media container') };
    } else {
      return { state: 'unknown' };
    }
  } catch {
    return { state: 'unknown' };
  }
  try {
    const publishResponse = await fetch(
      'https://graph.facebook.com/v22.0/' + encodeURIComponent(config.igUserId) + '/media_publish',
      {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creation_id: creationId, access_token: config.token }),
      },
    );
    const publishData = await publishResponse.json().catch(() => ({}));
    if (publishResponse.ok && typeof publishData?.id === 'string' && publishData.id) {
      return { state: 'published', postId: publishData.id };
    }
    if ([400, 401, 403, 404, 429].includes(publishResponse.status)) {
      return { state: 'rejected', code: publishResponse.status, error: rejectedError(publishData, 'Instagram rejected publishing the media') };
    }
  } catch {
    // Transport error during publish: delivery is unconfirmed.
  }
  return { state: 'unknown' };
}

async function publishX(config, text) {
  try {
    const response = await fetch('https://api.x.com/2/tweets', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: 'Bearer ' + config.token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });
    const data = await response.json().catch(() => ({}));
    const postId = data?.data?.id;
    if (response.ok && typeof postId === 'string' && postId) {
      const postUrl = config.handle
        ? 'https://x.com/' + encodeURIComponent(config.handle) + '/status/' + encodeURIComponent(postId)
        : 'https://x.com/i/web/status/' + encodeURIComponent(postId);
      return { state: 'published', postId, postUrl };
    }
    if ([400, 401, 403, 404, 422, 429].includes(response.status)) {
      return { state: 'rejected', code: response.status, error: rejectedError(data, 'X rejected the post') };
    }
  } catch {
    // Transport error or timeout: delivery is unconfirmed.
  }
  return { state: 'unknown' };
}

export async function publishToChannel(settings, channelId, text, imageUrl = '') {
  const config = readChannelConfig(settings, channelId, true);
  if (!config?.configured) {
    return { state: 'blocked', error: 'Channel settings are missing or incomplete' };
  }
  if (channelId === 'telegram') {
    const result = await publishText(config.token, config.destination, text);
    if (result.state === 'published') {
      const handle = config.destination.startsWith('@') ? config.destination.slice(1) : '';
      return {
        ...result,
        postId: String(result.messageId),
        ...(handle && { postUrl: 'https://t.me/' + encodeURIComponent(handle) + '/' + result.messageId }),
      };
    }
    return result;
  }
  if (channelId === 'linkedin') return publishLinkedIn(config, text);
  if (channelId === 'facebook') return publishFacebook(config, text, imageUrl);
  if (channelId === 'instagram') return publishInstagram(config, text, imageUrl);
  if (channelId === 'x') return publishX(config, text);
  return { state: 'rejected', code: 400, error: 'Unknown social channel' };
}
