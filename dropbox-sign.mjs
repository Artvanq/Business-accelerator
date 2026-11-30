import { createHash } from 'node:crypto';

const host = 'https://api.hellosign.com/v3/signature_request/';
export const maxPdfBytes = 8 * 1024 * 1024;
export const validRequestId = value => typeof value === 'string' && /^[a-fA-F0-9]{32,64}$/.test(value);

export function signatureConfig(settings, readKey = false) {
  const profile = settings.list().find(item => item.name === 'Dropbox Sign');
  const configured = Boolean(profile?.keys.includes('API_KEY'));
  const testMode = profile?.parameters?.test_mode !== false;
  let key;
  if (configured && readKey) {
    try { key = settings.readSecret('Dropbox Sign', 'API_KEY')?.trim(); } catch {}
    if (!key || /[:\r\n]/.test(key)) throw new Error('Check the API_KEY in the Dropbox Sign profile');
  }
  if (readKey && !configured) throw new Error('Create a Dropbox Sign profile with an API_KEY');
  return { configured, testMode, ...(readKey && { key }) };
}

export function validateSubmission(input) {
  if (!Array.isArray(input.signers) || input.signers.length < 1 || input.signers.length > 4) {
    throw new Error('Specify one to four signers');
  }
  const signers = input.signers.map(item => {
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    const email = typeof item?.email === 'string' ? item.email.trim() : '';
    if (!name || name.length > 160 || email.length > 250 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Specify the name and email of each signer');
    }
    return { name, email };
  });
  if (new Set(signers.map(signer => signer.email.toLowerCase())).size !== signers.length) throw new Error('Signer emails must be unique');
  if (typeof input.pdf !== 'string' || input.pdf.length > Math.ceil(maxPdfBytes / 3) * 4 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(input.pdf)) throw new Error('Upload a PDF up to 8 MB');
  const pdf = Buffer.from(input.pdf, 'base64');
  if (pdf.length > maxPdfBytes || pdf.subarray(0, 5).toString() !== '%PDF-') throw new Error('Upload a valid PDF up to 8 MB');
  return { signers, pdf, digest: createHash('sha256').update(pdf).digest('hex') };
}

function request(path, key, options = {}) {
  return fetch(host + path, {
    ...options, redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { Authorization: 'Basic ' + Buffer.from(key + ':').toString('base64') },
  });
}

function statusOf(value) {
  if (value.is_declined === true) return 'declined';
  if (value.is_complete === true && value.has_error !== true) return 'signed';
  return 'sent';
}

export async function sendSignature(config, task, submission, attempt) {
  const form = new FormData();
  form.append('files[0]', new Blob([submission.pdf], { type: 'application/pdf' }), 'contract.pdf');
  form.set('title', task.title);
  form.set('test_mode', config.testMode ? '1' : '0');
  form.set('metadata[workflow_attempt]', attempt);
  submission.signers.forEach((signer, index) => {
    form.set('signers[' + index + '][name]', signer.name);
    form.set('signers[' + index + '][email_address]', signer.email);
  });
  try {
    const response = await request('send', config.key, { method: 'POST', body: form });
    const data = await response.json();
    const value = data?.signature_request;
    if (response.ok && validRequestId(value?.signature_request_id)) return { state: statusOf(value), requestId: value.signature_request_id };
    if (data?.error && [400, 401, 403, 404, 422, 429].includes(response.status)) return { state: 'rejected', code: response.status };
  } catch {}
  return { state: 'unknown' };
}

export async function readSignature(config, id, attempt) {
  if (!validRequestId(id)) throw new Error('Specify the Dropbox Sign request ID');
  let response, value;
  try {
    response = await request(id, config.key);
    value = (await response.json())?.signature_request;
  } catch {}
  if (!response?.ok || value?.signature_request_id !== id) throw new Error('Failed to get Dropbox Sign status');
  if (value.metadata?.workflow_attempt !== attempt) throw new Error('The request belongs to a different send attempt');
  if (value.has_error === true) throw new Error('Dropbox Sign reported a request processing error');
  return { state: statusOf(value), requestId: id };
}

export async function signedPdf(config, id) {
  if (!validRequestId(id)) throw new Error('Contract file is unavailable');
  let response;
  try { response = await request('files/' + id + '?file_type=pdf', config.key); } catch {}
  if (response?.status === 409) throw new Error('Dropbox Sign is still preparing the PDF. Try downloading again later.');
  if (!response?.ok || !response.body || !response.headers.get('content-type')?.toLowerCase().includes('application/pdf')) {
    throw new Error('Dropbox Sign did not return a PDF');
  }
  return response.body;
}
