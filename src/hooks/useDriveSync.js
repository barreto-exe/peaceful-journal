import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { subscribeEntriesTree } from '../data/journalDb.js';
import { buildMonthlyDocs, signatureOf } from '../data/driveExport.js';
import {
  createDriveClient,
  DriveAuthError,
  DriveCancelledError,
  loadGoogleIdentity,
  requestDriveToken,
  revokeDriveToken,
  syncDocs,
  trashDocs,
} from '../data/googleDrive.js';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const CHANGE_DELAY_MS = 5000;

const storageKey = (uid) => `pj.drive.${uid}`;

/**
 * What this browser remembers about the connection. Never includes the token or journal text.
 *
 * @typedef {{ email: string, signature: string, lastSyncAt: number, folderUrl: string }} Connection
 */

/** @returns {Connection | null} */
function readConnection(uid) {
  if (!uid) return null;
  try {
    return JSON.parse(window.localStorage.getItem(storageKey(uid)));
  } catch {
    return null;
  }
}

/** Prevents two tabs from creating the same document at the same time. */
function withLock(uid, task) {
  if (!window.navigator.locks) return task();
  return window.navigator.locks.request(storageKey(uid), task);
}

/**
 * Keeps a copy of the journal in the user's own Google Drive while the app is open.
 *
 * Google only gives the browser a token for about an hour and renewing it requires a click, so
 * `status` becomes `needsClick` when there are changes to copy and no valid token.
 *
 * @param {string | undefined} uid
 */
export function useDriveSync(uid) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const available = Boolean(CLIENT_ID);

  const [connection, setConnection] = useState(() => readConnection(uid));
  const [status, setStatus] = useState(/** @type {'idle'|'syncing'|'synced'|'needsClick'|'error'} */ ('idle'));
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null);
  const [tree, setTree] = useState(undefined);
  // Bumped to copy right away instead of waiting for the next change.
  const [request, setRequest] = useState({ id: 0, force: false });

  const tokenRef = useRef(null);
  const uidRef = useRef(uid);
  const handledRequestRef = useRef(0);
  const connected = available && Boolean(connection);

  const labels = useMemo(() => {
    const tr = i18n.getFixedT(locale);
    return {
      notice: tr('drive.doc.notice'),
      untitled: tr('journal.untitled'),
      mood: tr('journal.moodLabel'),
      tags: tr('journal.tagsLabel'),
      moods: {
        terrible: tr('journal.moodTerrible'),
        gloomy: tr('journal.moodGloomy'),
        fine: tr('journal.moodFine'),
        good: tr('journal.moodGood'),
        great: tr('journal.moodGreat'),
      },
    };
  }, [i18n, locale]);

  // A different user must never inherit the previous token, data or status.
  useEffect(() => {
    uidRef.current = uid;
    tokenRef.current = null;
    setConnection(readConnection(uid));
    setStatus('idle');
    setError('');
    setProgress(null);
    setTree(undefined);
  }, [uid]);

  // Other tabs share the connection and the result of each copy.
  useEffect(() => {
    if (!uid) return undefined;
    const handleStorage = (event) => {
      if (event.key === storageKey(uid)) setConnection(readConnection(uid));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [uid]);

  const saveConnection = useCallback((next) => {
    if (next) window.localStorage.setItem(storageKey(uid), JSON.stringify(next));
    else window.localStorage.removeItem(storageKey(uid));
    if (uidRef.current === uid) setConnection(next);
  }, [uid]);

  const preload = useCallback(() => {
    if (available) loadGoogleIdentity().catch(() => {});
  }, [available]);

  useEffect(() => {
    if (connected) preload();
  }, [connected, preload]);

  useEffect(() => {
    if (!uid || !connected) return undefined;
    return subscribeEntriesTree(uid, setTree);
  }, [uid, connected]);

  const signature = connection?.signature;

  useEffect(() => {
    if (!uid || !connected || tree === undefined) return undefined;

    let cancelled = false;
    const isRequested = request.id !== handledRequestRef.current;

    const timer = window.setTimeout(async () => {
      try {
        const docs = await buildMonthlyDocs(tree, { locale, labels });
        const nextSignature = await signatureOf(docs);
        if (cancelled) return;

        const force = isRequested && request.force;
        if (nextSignature === signature && !force) {
          handledRequestRef.current = request.id;
          setStatus('synced');
          return;
        }

        const token = tokenRef.current;
        if (!token || Date.now() >= token.expiresAt) {
          setStatus('needsClick');
          return;
        }

        handledRequestRef.current = request.id;
        setStatus('syncing');
        setError('');
        await withLock(uid, async () => {
          // Disconnected (here or in another tab) while waiting: do not copy again.
          if (!readConnection(uid)) return;
          const { folderUrl } = await syncDocs(createDriveClient(token.value), {
            uid,
            docs,
            onProgress: (done, total) => {
              if (uidRef.current === uid) setProgress({ done, total });
            },
          });
          const current = readConnection(uid);
          if (!current) return;
          saveConnection({ ...current, signature: nextSignature, lastSyncAt: Date.now(), folderUrl });
        });
        if (uidRef.current === uid) setStatus('synced');
      } catch (e) {
        if (uidRef.current !== uid) return;
        if (e instanceof DriveAuthError) {
          tokenRef.current = null;
          setStatus('needsClick');
        } else {
          setStatus('error');
          setError(e?.message || String(e));
        }
      } finally {
        if (uidRef.current === uid) setProgress(null);
      }
    }, isRequested ? 0 : CHANGE_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [uid, connected, tree, locale, labels, signature, request, saveConnection]);

  /** Runs `task` with a valid token, opening the Google window if needed. */
  const withToken = useCallback(async (task) => {
    setError('');
    try {
      if (!tokenRef.current || Date.now() >= tokenRef.current.expiresAt) {
        const token = await requestDriveToken({ clientId: CLIENT_ID, email: readConnection(uid)?.email });
        if (uidRef.current !== uid) return;
        tokenRef.current = token;
      }
      await task(tokenRef.current.value);
    } catch (e) {
      if (uidRef.current !== uid || e instanceof DriveCancelledError) return;
      if (e instanceof DriveAuthError) {
        tokenRef.current = null;
        setError(t('drive.permissionMissing'));
      } else {
        setError(e?.message || String(e));
      }
    }
  }, [uid, t]);

  const requestSync = useCallback(() => {
    setRequest((prev) => ({ id: prev.id + 1, force: true }));
  }, []);

  const connect = useCallback(() => withToken(async (accessToken) => {
    // Only used to pick the same Google account next time, so failing is fine.
    const email = await createDriveClient(accessToken).getAccountEmail().catch(() => '');
    saveConnection({ email, signature: '', lastSyncAt: 0, folderUrl: '' });
    requestSync();
  }), [withToken, saveConnection, requestSync]);

  const syncNow = useCallback(() => withToken(async () => requestSync()), [withToken, requestSync]);

  const forget = useCallback(async () => {
    const token = tokenRef.current;
    tokenRef.current = null;
    saveConnection(null);
    setTree(undefined);
    setStatus('idle');
    setError('');
    if (token) await revokeDriveToken(token.value).catch(() => {});
  }, [saveConnection]);

  const disconnectAndTrash = useCallback(() => withToken(async (accessToken) => {
    await withLock(uid, async () => {
      await trashDocs(createDriveClient(accessToken), uid);
      // Inside the lock, so a queued copy cannot recreate what was just removed.
      saveConnection(null);
    });
    await forget();
  }), [withToken, uid, saveConnection, forget]);

  return {
    available,
    connected,
    status,
    error,
    progress,
    email: connection?.email || '',
    lastSyncAt: connection?.lastSyncAt || 0,
    folderUrl: connection?.folderUrl || '',
    preload,
    connect,
    syncNow,
    disconnect: forget,
    disconnectAndTrash,
  };
}
