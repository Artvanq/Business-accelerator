export const cmsOrder = ['wordpress', 'shopify', 'webflow'];

export const cmsPlatforms = {
  wordpress: {
    id: 'wordpress',
    label: 'WordPress',
    profileName: 'WordPress',
    setupHint: 'Profile "WordPress": parameters site_url and username, key APP_PASSWORD.',
  },
  shopify: {
    id: 'shopify',
    label: 'Shopify',
    profileName: 'Shopify',
    setupHint: 'Profile "Shopify": parameters shop_domain (e.g. store.myshopify.com) and blog_id, key ACCESS_TOKEN.',
  },
  webflow: {
    id: 'webflow',
    label: 'Webflow',
    profileName: 'Webflow',
    setupHint: 'Profile "Webflow": parameter collection_id (optional site_url), key API_TOKEN.',
  },
};

function profileFor(settings, name) {
  return settings.list().find(item => item.name === name);
}

function trimmedParam(profile, key) {
  const value = profile?.parameters?.[key];
  return typeof value === 'string' ? value.trim() : Number.isSafeInteger(value) ? String(value) : '';
}

function readSecretSafe(settings, profileName, keyName) {
  try {
    const value = settings.readSecret(profileName, keyName)?.trim();
    return typeof value === 'string' && value ? value : '';
  } catch {
    return '';
  }
}

function normalizeBaseUrl(raw) {
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function slugify(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96) || 'article';
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

export function toHtml(markdown) {
  const lines = String(markdown ?? '').replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let inList = false;
  const closeList = () => {
    if (inList) {
      html.push('</ul>');
      inList = false;
    }
  };
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${escapeHtml(heading[2])}</h${level}>`);
      continue;
    }
    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      if (!inList) {
        html.push('<ul>');
        inList = true;
      }
      html.push(`<li>${escapeHtml(bullet[1])}</li>`);
      continue;
    }
    closeList();
    html.push(`<p>${escapeHtml(line)}</p>`);
  }
  closeList();
  return html.join('\n');
}

export function articleBacklink(input, config) {
  if (!input || typeof input.domain !== 'string' || typeof input.target !== 'string' || input.target.length > 1000) {
    throw new Error('Specify the placement domain and backlink target URL');
  }
  const normalizeHost = host => host.toLowerCase().replace(/^www\./, '');
  const site = config.siteUrl || (config.shopDomain && 'https://' + config.shopDomain);
  if (!site || normalizeHost(new URL(site).hostname) !== normalizeHost(input.domain.trim())) {
    throw new Error('Select the CMS configured for the backlink placement domain');
  }
  let url;
  try { url = new URL(input.target); } catch { throw new Error('Enter a valid backlink target URL'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Enter a valid backlink target URL');
  }
  const anchor = typeof input.anchor === 'string' ? input.anchor.trim().slice(0, 160) : '';
  return { target: url.href, anchor: anchor || url.hostname };
}

export function readCmsConfig(settings, platformId, includeSecret = false) {
  const meta = cmsPlatforms[platformId];
  if (!meta) return null;
  const profile = profileFor(settings, meta.profileName);
  if (!profile) return { configured: false, destination: '' };

  if (platformId === 'wordpress') {
    const siteUrl = normalizeBaseUrl(trimmedParam(profile, 'site_url'));
    const username = trimmedParam(profile, 'username');
    if (!siteUrl || !username || !profile.keys.includes('APP_PASSWORD')) {
      return { configured: false, destination: '' };
    }
    if (!includeSecret) return { configured: true, destination: siteUrl };
    const password = readSecretSafe(settings, 'WordPress', 'APP_PASSWORD');
    return password ? { configured: true, destination: siteUrl, siteUrl, username, password } : { configured: false, destination: '' };
  }

  if (platformId === 'shopify') {
    const shopDomain = trimmedParam(profile, 'shop_domain').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    const blogId = trimmedParam(profile, 'blog_id');
    if (!/^[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(shopDomain) || !/^[0-9]{1,32}$/.test(blogId) || !profile.keys.includes('ACCESS_TOKEN')) {
      return { configured: false, destination: '' };
    }
    const destination = shopDomain + ' (blog ' + blogId + ')';
    if (!includeSecret) return { configured: true, destination };
    const token = readSecretSafe(settings, 'Shopify', 'ACCESS_TOKEN');
    return token ? { configured: true, destination, shopDomain, blogId, token } : { configured: false, destination: '' };
  }

  if (platformId === 'webflow') {
    const collectionId = trimmedParam(profile, 'collection_id');
    const siteUrl = normalizeBaseUrl(trimmedParam(profile, 'site_url'));
    if (!/^[a-fA-F0-9]{12,64}$/.test(collectionId) || !profile.keys.includes('API_TOKEN')) {
      return { configured: false, destination: '' };
    }
    const destination = siteUrl || ('Collection ' + collectionId.slice(0, 10));
    if (!includeSecret) return { configured: true, destination };
    const token = readSecretSafe(settings, 'Webflow', 'API_TOKEN');
    return token ? { configured: true, destination, collectionId, siteUrl, token } : { configured: false, destination: '' };
  }

  return { configured: false, destination: '' };
}

export function listCmsPlatforms(settings) {
  return cmsOrder.map(id => {
    const meta = cmsPlatforms[id];
    const config = readCmsConfig(settings, id, false);
    return {
      id: meta.id,
      label: meta.label,
      profileName: meta.profileName,
      setupHint: meta.setupHint,
      configured: Boolean(config?.configured),
      destination: config?.destination ?? '',
    };
  });
}

function rejectedError(data, fallback) {
  const message = data?.message || data?.error || data?.errors?.base?.[0] || fallback;
  return typeof message === 'string' ? message.slice(0, 240) : fallback;
}

async function publishWordPress(config, article) {
  try {
    const auth = Buffer.from(config.username + ':' + config.password).toString('base64');
    const response = await fetch(config.siteUrl + '/wp-json/wp/v2/posts', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: 'Basic ' + auth,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: article.title,
        content: article.html,
        slug: article.slug,
        status: article.status === 'publish' ? 'publish' : 'draft',
        ...(article.excerpt && { excerpt: article.excerpt }),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data?.id) {
      return {
        state: 'published',
        postId: String(data.id),
        ...(typeof data.link === 'string' && { postUrl: data.link }),
        cmsStatus: data.status || article.status,
      };
    }
    if ([400, 401, 403, 404, 422, 429].includes(response.status)) {
      return { state: 'rejected', code: response.status, error: rejectedError(data, 'WordPress rejected the article') };
    }
  } catch {
    // Transport error or timeout: delivery is unconfirmed.
  }
  return { state: 'unknown' };
}

async function publishShopify(config, article) {
  try {
    const response = await fetch(
      'https://' + config.shopDomain + '/admin/api/2025-01/blogs/' + encodeURIComponent(config.blogId) + '/articles.json',
      {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: {
          'X-Shopify-Access-Token': config.token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          article: {
            title: article.title,
            body_html: article.html,
            handle: article.slug,
            published: article.status === 'publish',
            ...(article.excerpt && { summary_html: toHtml(article.excerpt) }),
          },
        }),
      },
    );
    const data = await response.json().catch(() => ({}));
    if (response.ok && data?.article?.id) {
      const handle = data.article.handle || article.slug;
      return {
        state: 'published',
        postId: String(data.article.id),
        postUrl: 'https://' + config.shopDomain + '/blogs/' + encodeURIComponent(config.blogId) + '/' + encodeURIComponent(handle),
        cmsStatus: data.article.published_at ? 'publish' : 'draft',
      };
    }
    if ([400, 401, 403, 404, 422, 429].includes(response.status)) {
      return { state: 'rejected', code: response.status, error: rejectedError(data, 'Shopify rejected the article') };
    }
  } catch {
    // Transport error or timeout: delivery is unconfirmed.
  }
  return { state: 'unknown' };
}

async function publishWebflow(config, article) {
  try {
    const endpoint = 'https://api.webflow.com/v2/collections/' + encodeURIComponent(config.collectionId) +
      (article.status === 'publish' ? '/items/live' : '/items');
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: 'Bearer ' + config.token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        isArchived: false,
        isDraft: article.status !== 'publish',
        fieldData: {
          name: article.title,
          slug: article.slug,
          'post-body': article.html,
          ...(article.excerpt && { 'post-summary': article.excerpt }),
        },
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data?.id) {
      return {
        state: 'published',
        postId: String(data.id),
        ...(config.siteUrl && { postUrl: config.siteUrl + '/' + encodeURIComponent(article.slug) }),
        cmsStatus: article.status === 'publish' ? 'publish' : 'draft',
      };
    }
    if ([400, 401, 403, 404, 422, 429].includes(response.status)) {
      return { state: 'rejected', code: response.status, error: rejectedError(data, 'Webflow rejected the article') };
    }
  } catch {
    // Transport error or timeout: delivery is unconfirmed.
  }
  return { state: 'unknown' };
}

export async function publishArticle(settings, platformId, input) {
  const config = readCmsConfig(settings, platformId, true);
  if (!config?.configured) {
    return { state: 'blocked', error: 'CMS settings are missing or incomplete' };
  }
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const body = typeof input.body === 'string' ? input.body.trim() : '';
  if (!title || !body) return { state: 'rejected', code: 400, error: 'Article title and body are required' };
  const slug = slugify(input.slug?.trim() || title);
  const excerpt = typeof input.excerpt === 'string' ? input.excerpt.trim().slice(0, 500) : '';
  const status = input.status === 'publish' ? 'publish' : 'draft';
  let html = toHtml(body);
  if (input.backlink !== undefined) {
    let backlink;
    try { backlink = articleBacklink(input.backlink, config); }
    catch (error) { return { state: 'rejected', code: 400, error: error.message }; }
    html += `\n<p><a href="${escapeHtml(backlink.target)}">${escapeHtml(backlink.anchor)}</a></p>`;
  }
  const article = { title, html, slug, excerpt, status };

  if (platformId === 'wordpress') return publishWordPress(config, article);
  if (platformId === 'shopify') return publishShopify(config, article);
  if (platformId === 'webflow') return publishWebflow(config, article);
  return { state: 'rejected', code: 400, error: 'Unknown CMS platform' };
}
