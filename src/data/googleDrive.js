/**
 * Google Drive access from the browser, with no backend.
 *
 * Uses the `drive.file` scope: the app only sees the files it created itself.
 */

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const DOC_MIME = 'application/vnd.google-apps.document';
const FOLDER_NAME = 'Peaceful Journal';
const PARALLEL_UPLOADS = 3;
const MAX_ATTEMPTS = 4;

/** The access token is missing, expired or revoked: the user has to click again. */
export class DriveAuthError extends Error {
  constructor(message = 'Google Drive authorization required') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

/** The user closed or cancelled the Google window. */
export class DriveCancelledError extends Error {
  constructor() {
    super('Google authorization cancelled');
    this.name = 'DriveCancelledError';
  }
}

let gisPromise = null;

/**
 * Loads Google Identity Services once. Call it before the user clicks, so the popup opens
 * within the click and browsers do not block it.
 */
export function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SRC;
      script.async = true;
      script.onload = () => resolve(window.google.accounts.oauth2);
      script.onerror = () => {
        gisPromise = null;
        script.remove();
        reject(new Error('Could not load Google sign-in'));
      };
      document.head.appendChild(script);
    });
  }
  return gisPromise;
}

/**
 * Opens the Google window. Must run in response to a user click.
 *
 * @param {{ clientId: string, email?: string }} options `email` skips the account chooser
 * @returns {Promise<{ value: string, expiresAt: number }>}
 */
export async function requestDriveToken({ clientId, email }) {
  const oauth2 = await loadGoogleIdentity();
  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      include_granted_scopes: false,
      prompt: email ? '' : 'select_account',
      ...(email ? { login_hint: email } : null),
      callback: (response) => {
        if (response.error === 'access_denied') {
          reject(new DriveCancelledError());
        } else if (response.error) {
          reject(new Error(response.error_description || response.error));
        } else if (!oauth2.hasGrantedAllScopes(response, SCOPE)) {
          reject(new DriveAuthError());
        } else {
          resolve({
            value: response.access_token,
            // Stop using it one minute early to avoid failing halfway.
            expiresAt: Date.now() + (Number(response.expires_in) - 60) * 1000,
          });
        }
      },
      error_callback: (error) => {
        reject(error?.type === 'popup_closed' ? new DriveCancelledError() : new Error(error?.message || error?.type));
      },
    });
    client.requestAccessToken();
  });
}

/** @param {string} accessToken */
export async function revokeDriveToken(accessToken) {
  const oauth2 = await loadGoogleIdentity();
  await new Promise((resolve) => {
    oauth2.revoke(accessToken, resolve);
  });
}

const wait = (ms) => new Promise((resolve) => {
  setTimeout(resolve, ms);
});

async function readError(response) {
  try {
    const { error } = await response.json();
    return { message: error?.message || `HTTP ${response.status}`, reason: error?.errors?.[0]?.reason || '' };
  } catch {
    return { message: `HTTP ${response.status}`, reason: '' };
  }
}

/**
 * @param {string} accessToken
 * @param {{ fetchImpl?: typeof fetch, retryDelayMs?: number }} [options]
 */
export function createDriveClient(accessToken, { fetchImpl, retryDelayMs = 1000 } = {}) {
  const doFetch = fetchImpl || ((...args) => fetch(...args));

  async function request(url, { headers, ...init } = {}) {
    for (let attempt = 1; ; attempt += 1) {
      const response = await doFetch(url, {
        ...init,
        headers: { ...headers, Authorization: `Bearer ${accessToken}` },
      });
      if (response.ok) return response.json();

      const { message, reason } = await readError(response);
      if (response.status === 401) throw new DriveAuthError(message);

      const temporary = response.status === 429
        || response.status >= 500
        || /rateLimitExceeded/iu.test(reason);
      if (!temporary || attempt >= MAX_ATTEMPTS) throw new Error(message);
      await wait(retryDelayMs * 2 ** (attempt - 1));
    }
  }

  function upload(url, method, metadata, html) {
    const boundary = `pj-${globalThis.crypto.randomUUID()}`;
    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      JSON.stringify(metadata),
      `--${boundary}`,
      'Content-Type: text/html; charset=UTF-8',
      '',
      html,
      `--${boundary}--`,
      '',
    ].join('\r\n');
    return request(url, {
      method,
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    });
  }

  return {
    async getAccountEmail() {
      const { user } = await request(`${API}/about?fields=user(emailAddress)`);
      return user?.emailAddress || '';
    },

    /** Files this app created for a journal user, oldest first. */
    async listFiles(uid) {
      const files = [];
      let pageToken = '';
      do {
        const params = new URLSearchParams({
          q: `appProperties has { key='pjUid' and value='${uid}' } and trashed = false`,
          fields: 'nextPageToken,files(id,mimeType,webViewLink,appProperties)',
          orderBy: 'createdTime',
          pageSize: '1000',
        });
        if (pageToken) params.set('pageToken', pageToken);
        const page = await request(`${API}/files?${params}`);
        files.push(...(page.files || []));
        pageToken = page.nextPageToken || '';
      } while (pageToken);
      return files;
    },

    createFolder(uid) {
      return request(`${API}/files?fields=id,webViewLink`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME, appProperties: { pjUid: uid } }),
      });
    },

    createDoc(uid, folderId, doc) {
      return upload(`${UPLOAD}/files?uploadType=multipart&fields=id`, 'POST', {
        name: doc.name,
        mimeType: DOC_MIME,
        parents: [folderId],
        appProperties: { pjUid: uid, pjMonth: doc.month, pjHash: doc.hash },
      }, doc.html);
    },

    updateDoc(fileId, doc) {
      return upload(`${UPLOAD}/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id`, 'PATCH', {
        appProperties: { pjHash: doc.hash },
      }, doc.html);
    },

    trashFile(fileId) {
      return request(`${API}/files/${encodeURIComponent(fileId)}?fields=id`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trashed: true }),
      });
    },
  };
}

async function runInParallel(tasks, limit, onDone) {
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const task = tasks[next];
      next += 1;
      await task();
      done += 1;
      onDone?.(done, tasks.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
}

/**
 * Makes Drive match the given documents, touching only what changed.
 *
 * @param {ReturnType<typeof createDriveClient>} client
 * @param {{
 *  uid: string,
 *  docs: import('./driveExport.js').MonthlyDoc[],
 *  onProgress?: (done: number, total: number) => void,
 * }} options
 * @returns {Promise<{ folderUrl: string }>}
 */
export async function syncDocs(client, { uid, docs, onProgress }) {
  const files = await client.listFiles(uid);
  const folder = files.find((file) => file.mimeType === FOLDER_MIME) || await client.createFolder(uid);

  const byMonth = new Map();
  const tasks = [];
  for (const file of files) {
    const month = file.appProperties?.pjMonth;
    if (!month) continue;
    // Two devices copying at once can create the same month twice: keep the first.
    if (byMonth.has(month)) tasks.push(() => client.trashFile(file.id));
    else byMonth.set(month, file);
  }

  for (const doc of docs) {
    const existing = byMonth.get(doc.month);
    byMonth.delete(doc.month);
    if (!existing) tasks.push(() => client.createDoc(uid, folder.id, doc));
    else if (existing.appProperties.pjHash !== doc.hash) tasks.push(() => client.updateDoc(existing.id, doc));
  }

  // Months with no entries left: what is deleted in the journal is deleted in the copy.
  for (const file of byMonth.values()) tasks.push(() => client.trashFile(file.id));

  await runInParallel(tasks, PARALLEL_UPLOADS, onProgress);
  return { folderUrl: folder.webViewLink || '' };
}

/**
 * Moves the copied documents to the trash. The folder stays, since the user may have put
 * their own files in it.
 *
 * @param {ReturnType<typeof createDriveClient>} client
 * @param {string} uid
 */
export async function trashDocs(client, uid) {
  const files = await client.listFiles(uid);
  const tasks = files
    .filter((file) => file.appProperties?.pjMonth)
    .map((file) => () => client.trashFile(file.id));
  await runInParallel(tasks, PARALLEL_UPLOADS);
}
