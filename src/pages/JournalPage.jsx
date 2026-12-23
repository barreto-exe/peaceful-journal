import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Box,
  Drawer,
  IconButton,
  Snackbar,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
  Toolbar,
  useMediaQuery,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonIcon from '@mui/icons-material/Person';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useTheme } from '@mui/material/styles';
import { flushSync } from 'react-dom';
import dayjs from 'dayjs';
import 'dayjs/locale/es';
import 'dayjs/locale/en';
import { useTranslation } from 'react-i18next';
import HoldConfirmDialog from '../components/HoldConfirmDialog.jsx';
import TopNavBar from '../components/TopNavBar.jsx';
import EntryEditorView from './journal/EntryEditorView.jsx';
import EntryListView from './journal/EntryListView.jsx';
import JournalDrawer from './journal/JournalDrawer.jsx';
import {
  createEntry,
  deleteEntryAutosave,
  deleteEntry,
  finalizeEntryDraft,
  formatDateKey,
  renameEntryTag,
  saveEntryAutosave,
  promoteToDraft,
  subscribeEntriesForDate,
  subscribeEntriesTree,
} from '../data/journalDb.js';
import { getUserInitials } from '../utils/user.js';
import { htmlToPreviewHtml, stripHtmlToText } from '../utils/text.js';
import { formatTime, mergeDayAndTime } from '../utils/datetime.js';
import { withViewTransition } from '../utils/viewTransition.js';
import { getMood } from './journal/moods.js';

// Slightly wider to fit the calendar without causing horizontal overflow
const drawerWidth = 360;

const SAVED_NOTICE_MS = 4000;
const REMOVE_ANIMATION_MS = 240;

export default function JournalPage({
  user,
  profile,
  onLogout,
  onOpenProfile,
  onOpenAbout,
  registerBackHandler,
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));

  const [mobileOpen, setMobileOpen] = useState(false);
  const [selectedDate, setSelectedDay] = useState(() => dayjs());
  // A dayjs value keeps the locale it was created with, so follow the UI language explicitly.
  const selectedDay = useMemo(() => selectedDate.locale(i18n.language), [selectedDate, i18n.language]);
  const dateKey = useMemo(() => formatDateKey(selectedDay.toDate()), [selectedDay]);

  const [entries, setEntries] = useState([]);
  const [loadedDateKey, setLoadedDateKey] = useState('');
  const [selectedEntryId, setSelectedEntryId] = useState(null);
  const [editingDateKey, setEditingDateKey] = useState('');

  const editBaselineRef = useRef(null);
  const listScrollRef = useRef(0);

  // Card that opens into (and closes from) the entry page.
  const [morphEntryId, setMorphEntryId] = useState(null);
  const [removingEntryId, setRemovingEntryId] = useState(null);
  const [notice, setNotice] = useState('');

  const sessionId = useMemo(() => {
    const key = 'pj.sessionId';
    try {
      const existing = window.sessionStorage.getItem(key);
      if (existing) return existing;
      const created = (globalThis.crypto?.randomUUID?.() || `s_${Math.random().toString(16).slice(2)}_${Date.now()}`);
      window.sessionStorage.setItem(key, created);
      return created;
    } catch {
      return `s_${Math.random().toString(16).slice(2)}_${Date.now()}`;
    }
  }, []);

  const [entriesTree, setEntriesTree] = useState(null);
  const [activeTags, setActiveTags] = useState(() => new Set());

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameFromTag, setRenameFromTag] = useState('');
  const [renameToTag, setRenameToTag] = useState('');
  const [renaming, setRenaming] = useState(false);

  const normalizeTag = useCallback((tag) => {
    const v = String(tag || '').trim();
    if (!v) return '';
    return v.startsWith('#') ? v.slice(1).trim() : v;
  }, []);

  const renameTagInList = useCallback((tags, fromLower, toTag) => {
    if (!Array.isArray(tags) || tags.length === 0) return tags || [];
    const replaced = [];
    let changed = false;
    for (const raw of tags) {
      const cleaned = normalizeTag(raw);
      if (!cleaned) continue;
      if (cleaned.toLowerCase() === fromLower) {
        replaced.push(toTag);
        changed = true;
      } else {
        replaced.push(cleaned);
      }
    }
    if (!changed) return replaced;
    const seen = new Set();
    const deduped = [];
    for (const t0 of replaced) {
      const k = String(t0).toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      deduped.push(t0);
    }
    return deduped;
  }, [normalizeTag]);

  const normalizeTags = useCallback((tags) => {
    if (!Array.isArray(tags)) return [];
    /** @type {string[]} */
    const out = [];
    const seen = new Set();
    for (const raw of tags) {
      const cleaned = normalizeTag(raw);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
    }
    return out;
  }, [normalizeTag]);

  const availableTags = useMemo(() => {
    if (!entriesTree || typeof entriesTree !== 'object') return [];
    const map = new Map();

    for (const dateKey of Object.keys(entriesTree)) {
      const dayBucket = entriesTree[dateKey];
      if (!dayBucket || typeof dayBucket !== 'object') continue;

      for (const entryId of Object.keys(dayBucket)) {
        const entry = dayBucket[entryId];
        const tags = normalizeTags(entry?.draft?.tags ?? entry?.tags);
        for (const tag of tags) {
          const k = tag.toLowerCase();
          if (!map.has(k)) map.set(k, tag);
        }
      }
    }

    const tags = Array.from(map.values());
    tags.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    return tags;
  }, [entriesTree, normalizeTags]);

  const daysWithEntries = useMemo(() => {
    const set = new Set();
    if (!entriesTree || typeof entriesTree !== 'object') return set;

    const active = Array.from(activeTags).map((t) => normalizeTag(t)).filter(Boolean);
    const activeLower = active.map((t) => t.toLowerCase());
    const hasActive = activeLower.length > 0;

    for (const dateKey of Object.keys(entriesTree)) {
      const dayBucket = entriesTree[dateKey];
      if (!dayBucket || typeof dayBucket !== 'object') continue;

      let matches = false;
      for (const entryId of Object.keys(dayBucket)) {
        const entry = dayBucket[entryId];
        if (!entry || typeof entry !== 'object') continue;

        if (!hasActive) {
          matches = true;
          break;
        }

        const tags = normalizeTags(entry?.draft?.tags ?? entry.tags).map((t) => t.toLowerCase());
        if (tags.length === 0) continue;
        if (activeLower.some((t) => tags.includes(t))) {
          matches = true;
          break;
        }
      }

      if (matches) set.add(dateKey);
    }

    return set;
  }, [entriesTree, activeTags, normalizeTag, normalizeTags]);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftTags, setDraftTags] = useState(() => []);
  const [draftMood, setDraftMood] = useState('');
  const [entryTime, setEntryTime] = useState(() => dayjs());
  const [saving, setSaving] = useState(false);

  const handleChangeDraftBody = useCallback((html) => {
    const text = stripHtmlToText(String(html || '')).trim();
    setDraftBody(text ? String(html) : '');
  }, []);

  const [discardOpen, setDiscardOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState(null);

  const [isEditing, setIsEditing] = useState(false);
  /** Autosave and save feedback; see SaveProgress. */
  const [saveStatus, setSaveStatus] = useState('clean');

  useEffect(() => {
    try {
      dayjs.locale(i18n.language);
    } catch {
      // ignore
    }
  }, [i18n.language]);

  useEffect(() => {
    if (!user?.uid) return undefined;

    const unsub = subscribeEntriesForDate(user.uid, dateKey, (next) => {
      setEntries(next);
      setLoadedDateKey(dateKey);
    });
    return () => unsub();
  }, [user?.uid, dateKey]);

  useEffect(() => {
    if (!user?.uid) {
      setEntriesTree(null);
      return undefined;
    }

    const unsub = subscribeEntriesTree(user.uid, (tree) => {
      setEntriesTree(tree);
    });

    return () => unsub();
  }, [user?.uid]);

  const entriesById = useMemo(() => {
    /** @type {Record<string, any>} */
    const map = Object.create(null);
    for (const entry of entries) {
      map[entry.id] = entry;
    }
    return map;
  }, [entries]);

  const selectedEntry = useMemo(() => {
    if (!selectedEntryId) return null;
    return entriesById[selectedEntryId] || null;
  }, [entriesById, selectedEntryId]);

  const sessionAutosave = useMemo(() => {
    if (!selectedEntry) return null;
    const map = selectedEntry.autosaves;
    if (!map || typeof map !== 'object') return null;
    return map[sessionId] || null;
  }, [selectedEntry, sessionId]);

  const selectedEffectiveEntry = useMemo(() => {
    if (!selectedEntry) return null;
    // Read mode shows shared draft if any; edit mode prefers session autosave.
    if (isEditing && sessionAutosave) return sessionAutosave;
    return selectedEntry.draft || selectedEntry;
  }, [selectedEntry, isEditing, sessionAutosave]);

  useEffect(() => {
    if (!selectedEntryId) {
      setDraftTitle('');
      setDraftBody('');
      setDraftTags([]);
      setDraftMood('');
      setEntryTime(dayjs());
      editBaselineRef.current = null;
      return;
    }

    // Only hydrate from Firebase when not actively editing.
    if (!selectedEffectiveEntry) return;
    if (isEditing) return;

    setDraftTitle(selectedEffectiveEntry.title || '');
    setDraftBody(selectedEffectiveEntry.body || '');
    setDraftTags(normalizeTags(selectedEffectiveEntry.tags));
    setDraftMood(String(selectedEffectiveEntry.mood || ''));
    setEntryTime(dayjs((selectedEffectiveEntry.createdAt || Date.now())));
  }, [selectedEntryId, selectedEffectiveEntry, normalizeTags, isEditing]);

  useEffect(() => {
    if (selectedEntryId && !selectedEntry) {
      setSelectedEntryId(null);
    }
  }, [selectedEntryId, selectedEntry]);

  const isDraft = Boolean(selectedEntry?.draft);

  const isDirty = useMemo(() => {
    if (!isEditing) return false;
    const baseline = editBaselineRef.current;
    if (!baseline) return false;

    const baselineTags = normalizeTags(baseline.tags).join('\n').toLowerCase();
    const currentTags = normalizeTags(draftTags).join('\n').toLowerCase();

    return (
      draftTitle !== (baseline.title || '') ||
      draftBody !== (baseline.body || '') ||
      currentTags !== baselineTags ||
      String(draftMood || '') !== String(baseline.mood || '') ||
      (entryTime && baseline.createdAt !== entryTime.valueOf())
    );
  }, [isEditing, draftTitle, draftBody, draftTags, draftMood, entryTime, normalizeTags]);

  const flushAutosaveNow = useCallback(async () => {
    if (!user?.uid || !selectedEntryId || !editingDateKey || !isEditing) return;
    if (!isDirty) return;

    const mergedTime = mergeDayAndTime(selectedDay, entryTime);
    await saveEntryAutosave(user.uid, editingDateKey, selectedEntryId, sessionId, {
      title: draftTitle,
      body: draftBody,
      tags: normalizeTags(draftTags),
      mood: draftMood ? String(draftMood) : '',
      createdAt: mergedTime,
    });
  }, [user?.uid, selectedEntryId, editingDateKey, isEditing, isDirty, selectedDay, entryTime, draftTitle, draftBody, draftTags, draftMood, normalizeTags, sessionId]);

  const selectedEntryBodyText = useMemo(
    () => stripHtmlToText(selectedEntry?.body || '').trim(),
    [selectedEntry?.body],
  );

  const isUnsavedNewEntry = Boolean(
    selectedEntry &&
      (selectedEntry.title || '') === '' &&
      !selectedEntryBodyText &&
      selectedEntry.createdAt &&
      selectedEntry.updatedAt &&
      selectedEntry.createdAt === selectedEntry.updatedAt,
  );

  const isBlank = !String(draftTitle || '').trim() && !stripHtmlToText(String(draftBody || '')).trim();

  /**
   * Back to the day's list; the entry shrinks into its card.
   * `alsoChange` runs in the same transition (e.g. moving to another day).
   */
  const closeEntry = useCallback(async (alsoChange) => {
    await withViewTransition(
      () => {
        setSelectedEntryId(null);
        setEditingDateKey('');
        setIsEditing(false);
        setSaveStatus('clean');
        alsoChange?.();
      },
      () => window.scrollTo(0, alsoChange ? 0 : listScrollRef.current),
    );
    editBaselineRef.current = null;
  }, []);

  /** From editing to reading the same entry. */
  const showReadMode = useCallback(async (nextStatus = 'clean') => {
    await withViewTransition(
      () => {
        setIsEditing(false);
        setSaveStatus(nextStatus);
      },
      () => window.scrollTo(0, 0),
    );
    editBaselineRef.current = null;
  }, []);

  const promoteDraftAndClose = useCallback(async (alsoChange) => {
    if (!selectedEntryId) {
      alsoChange?.();
      return;
    }

    if (user?.uid && editingDateKey && isEditing) {
      if (isUnsavedNewEntry && isBlank) {
        // Nothing was written: do not leave an empty entry behind.
        await deleteEntry(user.uid, editingDateKey, selectedEntryId);
      } else {
        if (isDirty || sessionAutosave) {
          if (isDirty) {
            await flushAutosaveNow();
          }
          const mergedTime = mergeDayAndTime(selectedDay, entryTime);
          await promoteToDraft(user.uid, editingDateKey, selectedEntryId, sessionId, {
            title: draftTitle,
            body: draftBody,
            tags: normalizeTags(draftTags),
            mood: draftMood ? String(draftMood) : '',
            createdAt: mergedTime,
          });
          setNotice(t('journal.keptAsDraft'));
        }
        // Leaving editor ends this session's autosave.
        await deleteEntryAutosave(user.uid, editingDateKey, selectedEntryId, sessionId);
      }
    }

    await closeEntry(alsoChange);
  }, [user?.uid, selectedEntryId, editingDateKey, isEditing, isUnsavedNewEntry, isBlank, isDirty, sessionAutosave, selectedDay, entryTime, draftTitle, draftBody, draftTags, draftMood, normalizeTags, flushAutosaveNow, sessionId, closeEntry, t]);

  useEffect(() => {
    if (!user?.uid || !selectedEntryId || !editingDateKey || !isEditing) return undefined;
    if (!isDirty) return undefined;

    setSaveStatus('writing');
    let isCurrent = true;
    const mergedTime = mergeDayAndTime(selectedDay, entryTime);
    const handle = globalThis.setTimeout(() => {
      saveEntryAutosave(user.uid, editingDateKey, selectedEntryId, sessionId, {
        title: draftTitle,
        body: draftBody,
        tags: normalizeTags(draftTags),
        mood: draftMood ? String(draftMood) : '',
        createdAt: mergedTime,
      }).then(
        () => isCurrent && setSaveStatus('copied'),
        () => isCurrent && setSaveStatus('error'),
      );
    }, 450);

    return () => {
      isCurrent = false;
      globalThis.clearTimeout(handle);
    };
  }, [user?.uid, selectedEntryId, editingDateKey, isEditing, isDirty, selectedDay, entryTime, draftTitle, draftBody, draftTags, draftMood, normalizeTags, sessionId]);

  const beginEditing = useCallback((entry) => {
    const source = entry.autosaves?.[sessionId] || entry.draft || entry;
    const createdAt = source.createdAt || Date.now();
    setDraftTitle(source.title || '');
    setDraftBody(source.body || '');
    setDraftTags(normalizeTags(source.tags));
    setDraftMood(String(source.mood || ''));
    setEntryTime(dayjs(createdAt));

    editBaselineRef.current = {
      title: source.title || '',
      body: source.body || '',
      tags: normalizeTags(source.tags),
      mood: String(source.mood || ''),
      createdAt,
    };

    setSaveStatus('clean');
    setIsEditing(true);
  }, [sessionId, normalizeTags]);

  const handleStartEditing = useCallback(() => {
    if (!selectedEntry || isEditing) return;
    void withViewTransition(() => beginEditing(selectedEntry));
  }, [selectedEntry, isEditing, beginEditing]);

  const openEntry = useCallback((id, { edit = false } = {}) => {
    const entry = entriesById[id];
    if (!entry) return;
    listScrollRef.current = window.scrollY;
    // The card has to carry the shared name before the transition takes its snapshot.
    flushSync(() => setMorphEntryId(id));
    void withViewTransition(
      () => {
        setEditingDateKey(dateKey);
        setSelectedEntryId(id);
        setSaveStatus('clean');
        if (edit) beginEditing(entry);
        else setIsEditing(false);
      },
      () => window.scrollTo(0, 0),
    );
  }, [entriesById, dateKey, beginEditing]);

  const handleCreateEntry = useCallback(async () => {
    if (!user?.uid) return;
    const created = await createEntry(user.uid, dateKey);
    listScrollRef.current = 0;
    await withViewTransition(
      () => {
        setMorphEntryId(created.id);
        setEditingDateKey(dateKey);
        setSelectedEntryId(created.id);
        beginEditing(created);
        setMobileOpen(false);
      },
      () => window.scrollTo(0, 0),
    );
  }, [user?.uid, dateKey, beginEditing]);

  const canSave = isDirty || isDraft || Boolean(sessionAutosave);

  const handleSave = useCallback(async () => {
    if (!user?.uid || !selectedEntryId || saving) return;
    setSaving(true);
    try {
      const mergedTime = mergeDayAndTime(selectedDay, entryTime);

      await finalizeEntryDraft(user.uid, editingDateKey || dateKey, selectedEntryId, {
        title: draftTitle,
        body: draftBody,
        tags: normalizeTags(draftTags),
        mood: draftMood ? String(draftMood) : '',
        createdAt: mergedTime,
      });

      await deleteEntryAutosave(user.uid, editingDateKey || dateKey, selectedEntryId, sessionId);
      // Stay on the entry, now in read mode, so the result can be read right away.
      await showReadMode('saved');
    } catch {
      setNotice(t('journal.saveFailed'));
    } finally {
      setSaving(false);
    }
  }, [user?.uid, selectedEntryId, saving, selectedDay, entryTime, draftTitle, draftBody, draftTags, draftMood, dateKey, editingDateKey, normalizeTags, sessionId, showReadMode, t]);

  useEffect(() => {
    if (saveStatus !== 'saved') return undefined;
    const handle = globalThis.setTimeout(() => setSaveStatus('clean'), SAVED_NOTICE_MS);
    return () => globalThis.clearTimeout(handle);
  }, [saveStatus]);

  useEffect(() => {
    if (!isEditing) return undefined;
    const onKeyDown = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      if (canSave && !isBlank) void handleSave();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEditing, canSave, isBlank, handleSave]);

  /** One level up: editing -> reading -> list. */
  const handleBack = useCallback(async () => {
    if (!isEditing) {
      await closeEntry();
      return;
    }

    // If user leaves while editing an empty entry, delete it automatically.
    // Condition requested: no title AND no body.
    if (isBlank) {
      if (user?.uid && selectedEntryId) {
        await deleteEntry(user.uid, editingDateKey || dateKey, selectedEntryId);
      }
      await closeEntry();
      return;
    }

    // Only "Volver" can prompt discard.
    if (isDirty || sessionAutosave) {
      setDiscardOpen(true);
      return;
    }

    await showReadMode();
  }, [isEditing, isBlank, user?.uid, selectedEntryId, editingDateKey, dateKey, isDirty, sessionAutosave, closeEntry, showReadMode]);

  const handleConfirmDiscard = useCallback(async () => {
    if (!user?.uid || !selectedEntryId) return;
    setDiscardOpen(false);

    // If this is a newly created (unsaved) entry, discarding should cancel creation.
    // Otherwise we'd end up with an empty entry on the main list after deleting autosave.
    if (isUnsavedNewEntry && !isDraft) {
      await deleteEntry(user.uid, editingDateKey || dateKey, selectedEntryId);
      await closeEntry();
      return;
    }

    // Discard only this tab's autosave; do not touch shared draft.
    await deleteEntryAutosave(user.uid, editingDateKey || dateKey, selectedEntryId, sessionId);
    await showReadMode();
  }, [user?.uid, selectedEntryId, isUnsavedNewEntry, isDraft, dateKey, editingDateKey, sessionId, closeEntry, showReadMode]);

  const handleConfirmDelete = useCallback(async () => {
    const id = deleteTargetId;
    if (!user?.uid || !id) return;
    setDeleteTargetId(null);

    if (selectedEntryId) {
      await deleteEntry(user.uid, editingDateKey || dateKey, id);
      await closeEntry();
      return;
    }

    // From the list: let the card fold away before it disappears.
    setRemovingEntryId(id);
    await new Promise((resolve) => {
      globalThis.setTimeout(resolve, REMOVE_ANIMATION_MS);
    });
    try {
      await deleteEntry(user.uid, dateKey, id);
    } finally {
      setRemovingEntryId(null);
    }
  }, [user?.uid, deleteTargetId, selectedEntryId, dateKey, editingDateKey, closeEntry]);

  const handleHardwareBack = useCallback(async () => {
    if (mobileOpen) {
      setMobileOpen(false);
      return true;
    }

    if (discardOpen) {
      setDiscardOpen(false);
      return true;
    }

    if (deleteTargetId) {
      setDeleteTargetId(null);
      return true;
    }

    if (selectedEntryId) {
      // Never prompt on hardware back: leaving marks draft if needed.
      await promoteDraftAndClose();
      return true;
    }

    return false;
  }, [mobileOpen, discardOpen, deleteTargetId, selectedEntryId, promoteDraftAndClose]);

  useEffect(() => {
    if (!registerBackHandler) return undefined;

    const unregister = registerBackHandler(handleHardwareBack);
    return () => unregister?.();
  }, [registerBackHandler, handleHardwareBack]);

  const handleSelectDay = (day) => {
    setMobileOpen(false);
    void promoteDraftAndClose(() => setSelectedDay(day));
  };

  const toggleTag = (tag) => {
    const cleaned = normalizeTag(tag);
    if (!cleaned) return;
    setActiveTags((prev) => {
      const next = new Set(prev);
      const key = cleaned.toLowerCase();
      const prevKeys = new Set(Array.from(next).map((t) => normalizeTag(t).toLowerCase()));
      if (prevKeys.has(key)) {
        for (const t0 of Array.from(next)) {
          if (normalizeTag(t0).toLowerCase() === key) next.delete(t0);
        }
      } else {
        next.add(cleaned);
      }
      return next;
    });
  };

  const drawer = (
    <JournalDrawer
      t={t}
      selectedDay={selectedDay}
      onSelectDay={handleSelectDay}
      onToday={() => handleSelectDay(dayjs())}
      onCreateEntry={handleCreateEntry}
      locale={i18n.language}
      daysWithEntries={daysWithEntries}
      availableTags={availableTags}
      activeTags={activeTags}
      onToggleTag={toggleTag}
      onRenameTag={(tag) => {
        const cleaned = normalizeTag(tag);
        if (!cleaned) return;
        setRenameFromTag(cleaned);
        setRenameToTag(cleaned);
        setRenameOpen(true);
      }}
    />
  );

  const renameHint = (() => {
    const to = normalizeTag(renameToTag).toLowerCase();
    if (!to || to === normalizeTag(renameFromTag).toLowerCase()) return '';
    const existing = availableTags.find((tag) => tag.toLowerCase() === to);
    return existing ? t('journal.renameTagMerge', { tag: existing }) : t('journal.renameTagOk');
  })();

  const avatarText = getUserInitials(user, profile?.displayName);
  const filteredEntries = useMemo(() => {
    const active = Array.from(activeTags).map((t) => normalizeTag(t)).filter(Boolean);
    if (active.length === 0) return entries;
    const activeLower = active.map((t) => t.toLowerCase());
    return entries.filter((entry) => {
      const tags = normalizeTags(entry?.draft?.tags ?? entry?.tags).map((t) => t.toLowerCase());
      if (tags.length === 0) return false;
      return activeLower.some((t) => tags.includes(t));
    });
  }, [entries, activeTags, normalizeTag, normalizeTags]);

  const entriesForList = useMemo(() => {
    const lang = i18n.language;

    return filteredEntries.map((entry) => {
      const effective = entry.draft || entry;
      const title = effective.title?.trim() ? effective.title : t('journal.untitled');
      const bodyPreviewHtml = effective.body ? htmlToPreviewHtml(effective.body) : '';
      const timeLabel = formatTime(effective.createdAt, lang);

      const tags = normalizeTags(effective.tags);
      const mood = getMood(effective.mood, t);

      return {
        id: entry.id,
        title,
        bodyPreviewHtml,
        timeLabel,
        tags,
        moodLabel: mood?.label || '',
        moodEmoji: mood?.emoji || '',
        isDraft: Boolean(entry.draft),
      };
    });
  }, [filteredEntries, i18n.language, t, normalizeTags]);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex' }}>
      <TopNavBar
        title={t('appName')}
        onTitleClick={() => {
          void promoteDraftAndClose();
        }}
        left={!isDesktop ? (
          <IconButton
            color="inherit"
            edge="start"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={t('nav.calendarAndTags')}
          >
            <MenuIcon />
          </IconButton>
        ) : null}
        avatarText={avatarText}
        avatarAriaLabel={t('nav.openMenu')}
        menuItems={[
          {
            key: 'profile',
            label: t('nav.profile'),
            icon: <PersonIcon fontSize="small" />,
            onClick: () => {
              void promoteDraftAndClose().finally(() => onOpenProfile?.());
            },
          },
          { key: 'appearance' },
          {
            key: 'about',
            label: t('nav.about'),
            icon: <InfoOutlinedIcon fontSize="small" />,
            onClick: () => {
              void promoteDraftAndClose().finally(() => onOpenAbout?.());
            },
          },
          {
            key: 'logout',
            label: t('nav.logout'),
            icon: <LogoutIcon fontSize="small" />,
            onClick: () => {
              void promoteDraftAndClose().finally(() => onLogout?.());
            },
          },
        ]}
      />

      {isDesktop ? (
        <Drawer
          variant="permanent"
          sx={{
            width: drawerWidth,
            flexShrink: 0,
            [`& .MuiDrawer-paper`]: {
              width: drawerWidth,
              boxSizing: 'border-box',
              overflowX: 'hidden',
              bgcolor: 'background.default',
            },
          }}
        >
          <Toolbar />
          {drawer}
        </Drawer>
      ) : (
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            [`& .MuiDrawer-paper`]: {
              width: drawerWidth,
              maxWidth: '92vw',
              boxSizing: 'border-box',
              overflowX: 'hidden',
              bgcolor: 'background.default',
            },
          }}
        >
          <Toolbar />
          {drawer}
        </Drawer>
      )}

      <Box
        component="main"
        sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}
      >
        <Toolbar />

        {!selectedEntry ? (
          <EntryListView
            t={t}
            selectedDay={selectedDay}
            onSelectDay={handleSelectDay}
            daysWithEntries={daysWithEntries}
            isCompact={!isDesktop}
            loading={loadedDateKey !== dateKey}
            entries={entriesForList}
            morphEntryId={morphEntryId}
            removingEntryId={removingEntryId}
            activeTags={Array.from(activeTags)}
            onRemoveTag={toggleTag}
            onClearTags={() => setActiveTags(new Set())}
            onCreateEntry={handleCreateEntry}
            onOpenEntry={(id) => openEntry(id)}
            onEditEntry={(id) => openEntry(id, { edit: true })}
            onDeleteEntry={setDeleteTargetId}
          />
        ) : (
          <EntryEditorView
            t={t}
            locale={i18n.language}
            selectedDay={selectedDay}
            draftTitle={draftTitle}
            onChangeTitle={setDraftTitle}
            draftBody={draftBody}
            onChangeBody={handleChangeDraftBody}
            draftTags={draftTags}
            onChangeTags={setDraftTags}
            availableTags={availableTags}
            isDraft={isDraft}
            draftMood={draftMood}
            onChangeMood={setDraftMood}
            entryTime={entryTime}
            onChangeTime={setEntryTime}
            isEditing={isEditing}
            onStartEditing={handleStartEditing}
            canSave={canSave}
            isBlank={isBlank}
            saving={saving}
            saveStatus={saveStatus}
            onBack={handleBack}
            onSave={handleSave}
            onFinishEditing={() => void showReadMode()}
            onDelete={() => setDeleteTargetId(selectedEntryId)}
          />
        )}
      </Box>

      <HoldConfirmDialog
        open={discardOpen}
        title={t('journal.discardTitle')}
        body={t('journal.discardBody')}
        cancelLabel={t('journal.keepWriting')}
        confirmLabel={t('journal.holdToDiscard')}
        onCancel={() => setDiscardOpen(false)}
        onConfirm={handleConfirmDiscard}
      />

      <HoldConfirmDialog
        open={Boolean(deleteTargetId)}
        title={t('journal.deleteTitle')}
        body={t('journal.deleteBody')}
        cancelLabel={t('journal.cancel')}
        confirmLabel={t('journal.holdToDelete')}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={handleConfirmDelete}
      />

      <Snackbar
        open={Boolean(notice)}
        message={notice}
        autoHideDuration={4000}
        onClose={(_, reason) => {
          if (reason !== 'clickaway') setNotice('');
        }}
      />

      <Dialog
        open={renameOpen}
        onClose={() => {
          if (renaming) return;
          setRenameOpen(false);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>{t('journal.renameTagTitle')}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {t('journal.renameTagBody', { tag: renameFromTag })}
          </DialogContentText>
          <TextField
            label={t('journal.renameTagNewLabel')}
            value={renameToTag}
            onChange={(e) => setRenameToTag(e.target.value)}
            fullWidth
            autoFocus
            disabled={renaming}
            helperText={renameHint || ' '}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setRenameOpen(false)}
            color="inherit"
            disabled={renaming}
          >
            {t('journal.cancel')}
          </Button>
          <Button
            variant="contained"
            disabled={(() => {
              if (renaming) return true;
              const fromClean = normalizeTag(renameFromTag);
              const toClean = normalizeTag(renameToTag);
              if (!fromClean || !toClean) return true;
              if (fromClean.toLowerCase() === toClean.toLowerCase()) return true;
              return false;
            })()}
            onClick={async () => {
              if (!user?.uid) return;
              const fromClean = normalizeTag(renameFromTag);
              const toClean = normalizeTag(renameToTag);
              if (!fromClean || !toClean) return;
              if (fromClean.toLowerCase() === toClean.toLowerCase()) {
                setRenameOpen(false);
                return;
              }

              setRenaming(true);
              try {
                await renameEntryTag(user.uid, entriesTree, fromClean, toClean);

                // Keep local UI state in sync.
                setActiveTags((prev) => {
                  const next = new Set();
                  const fromLower = fromClean.toLowerCase();
                  for (const t0 of Array.from(prev || [])) {
                    const cleaned = normalizeTag(t0);
                    if (!cleaned) continue;
                    if (cleaned.toLowerCase() === fromLower) next.add(toClean);
                    else next.add(cleaned);
                  }
                  return next;
                });

                setDraftTags((prev) => renameTagInList(prev, fromClean.toLowerCase(), toClean));

                setRenameOpen(false);
              } finally {
                setRenaming(false);
              }
            }}
          >
            {t('journal.renameTagAction')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
