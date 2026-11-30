export function telegramDestination(settings) {
  const profile = settings.list().find(item => item.name === 'Telegram');
  const value = profile?.parameters?.chat_id;
  const destination = typeof value === 'string' ? value.trim() : Number.isSafeInteger(value) ? String(value) : '';
  if (!/^(@[A-Za-z0-9_]{5,32}|-?[1-9][0-9]{0,18})$/.test(destination) || !profile?.keys.includes('BOT_TOKEN')) return '';
  return destination;
}

export async function publishText(token, destination, draft) {
  try {
    const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: destination, text: draft }),
    });
    const data = await response.json();
    if (response.ok && data.ok === true && Number.isSafeInteger(data.result?.message_id) && data.result.message_id > 0) {
      return { state: 'published', messageId: data.result.message_id };
    }
    if (data.ok === false && [400, 401, 403, 404, 429].includes(response.status)) {
      return { state: 'rejected', code: response.status };
    }
  } catch {
    // A transport error does not reveal whether the request reached Telegram.
  }
  return { state: 'unknown' };
}
