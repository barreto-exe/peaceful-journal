import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  InputBase,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useCallback, useMemo, useRef, useState } from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddIcon from '@mui/icons-material/Add';
import CheckIcon from '@mui/icons-material/Check';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import RichTextEditor from '../../components/RichTextEditor.jsx';
import { readingFont, tagChipSx } from '../../theme.js';
import { formatTime } from '../../utils/datetime.js';
import { stripHtmlToText } from '../../utils/text.js';
import MoodPicker from './MoodPicker.jsx';
import SaveProgress from './SaveProgress.jsx';
import { getMood } from './moods.js';

/**
 * @typedef {import('dayjs').Dayjs} Dayjs
 */

// Shared by the title when reading and when editing, so switching does not move the text.
const titleSx = {
  fontFamily: readingFont,
  fontSize: { xs: '1.65rem', sm: '2rem' },
  fontWeight: 600,
  lineHeight: 1.25,
  letterSpacing: '-0.015em',
  overflowWrap: 'anywhere',
};

/**
 * One entry, on a single sheet with two states: reading and editing.
 *
 * @param {{
 *  t: (key: string, options?: object) => string,
 *  locale: string,
 *  selectedDay: Dayjs,
 *  draftTitle: string,
 *  onChangeTitle: (v: string) => void,
 *  draftBody: string,
 *  onChangeBody: (html: string) => void,
 *  draftTags: string[],
 *  onChangeTags: (tags: string[]) => void,
 *  availableTags: string[],
 *  isDraft?: boolean,
 *  draftMood: string,
 *  onChangeMood: (mood: string) => void,
 *  entryTime: Dayjs,
 *  onChangeTime: (v: Dayjs) => void,
 *  isEditing: boolean,
 *  onStartEditing: () => void,
 *  canSave: boolean,
 *  isBlank: boolean,
 *  saving: boolean,
 *  saveStatus: 'clean' | 'writing' | 'copied' | 'saved' | 'error',
 *  onBack: () => void,
 *  onSave: () => void,
 *  onFinishEditing: () => void,
 *  onDelete: () => void,
 * }} props
 */
export default function EntryEditorView({
  t,
  locale,
  selectedDay,
  draftTitle,
  onChangeTitle,
  draftBody,
  onChangeBody,
  draftTags,
  onChangeTags,
  availableTags,
  isDraft,
  draftMood,
  onChangeMood,
  entryTime,
  onChangeTime,
  isEditing,
  onStartEditing,
  canSave,
  isBlank,
  saving,
  saveStatus,
  onBack,
  onSave,
  onFinishEditing,
  onDelete,
}) {
  const bodyContainerRef = useRef(null);

  const [tagInputValue, setTagInputValue] = useState('');

  const normalizeTags = useCallback((values) => {
    const next = (values || [])
      .map((v) => String(v || '').trim())
      .map((v) => (v.startsWith('#') ? v.slice(1).trim() : v))
      .filter(Boolean);
    // Deduplicate (case-insensitive)
    const seen = new Set();
    /** @type {string[]} */
    const unique = [];
    for (const tag of next) {
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(tag);
    }
    return unique;
  }, []);

  const canAddTag = useMemo(() => {
    const cleaned = String(tagInputValue || '').trim();
    if (!cleaned) return false;
    const tag = cleaned.startsWith('#') ? cleaned.slice(1).trim() : cleaned;
    if (!tag) return false;
    const existing = (draftTags || []).some((t0) => String(t0).toLowerCase() === tag.toLowerCase());
    return !existing;
  }, [tagInputValue, draftTags]);

  const commitTagFromInput = useCallback(() => {
    const raw = String(tagInputValue || '').trim();
    const cleaned = raw.startsWith('#') ? raw.slice(1).trim() : raw;
    if (!cleaned) return;
    const next = normalizeTags([...(draftTags || []), cleaned]);
    onChangeTags(next);
    setTagInputValue('');
  }, [tagInputValue, draftTags, normalizeTags, onChangeTags]);

  const wordCount = useMemo(() => {
    // Blocks have no whitespace between them once the tags are gone.
    const text = stripHtmlToText(String(draftBody || '').replace(/<\/(p|li)>|<br\s*\/?>/gu, ' '));
    return text.split(/\s+/u).filter(Boolean).length;
  }, [draftBody]);

  const mood = getMood(draftMood, t);

  const focusBodyEditor = () => {
    // TipTap renders a contenteditable element inside EditorContent
    bodyContainerRef.current?.querySelector('[contenteditable="true"]')?.focus?.();
  };

  const handleBodyContainerMouseDown = (e) => {
    const editable = bodyContainerRef.current?.querySelector('[contenteditable="true"]');
    // If the user clicks inside the editor itself, let TipTap handle caret placement.
    if (!editable || editable.contains(e.target)) return;
    // Clicking the surrounding area should still focus the editor.
    window.requestAnimationFrame(focusBodyEditor);
  };

  let primaryAction;
  if (!isEditing) {
    primaryAction = (
      <Button variant="contained" startIcon={<EditOutlinedIcon />} onClick={onStartEditing}>
        {t('journal.edit')}
      </Button>
    );
  } else if (canSave || isBlank) {
    primaryAction = (
      <Button
        variant="contained"
        startIcon={<CheckIcon />}
        onClick={onSave}
        disabled={!canSave || isBlank || saving}
      >
        {t(saving ? 'journal.saving' : 'journal.save')}
      </Button>
    );
  } else {
    // Nothing to save: the same button just goes back to reading.
    primaryAction = (
      <Button variant="outlined" onClick={onFinishEditing}>
        {t('journal.done')}
      </Button>
    );
  }

  return (
    <Box sx={{ width: '100%', maxWidth: 760, mx: 'auto', px: { xs: 0, sm: 2 }, pb: { sm: 4 }, flex: 1, display: 'flex', flexDirection: 'column' }}>
      {/* Always in view, also with the on-screen keyboard open. */}
      <Box
        sx={{
          position: 'sticky',
          top: { xs: 56, sm: 64 },
          zIndex: 3,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: { xs: 1, sm: 0 },
          py: 1,
          bgcolor: 'background.default',
        }}
      >
        <Button startIcon={<ArrowBackIcon />} onClick={onBack} color="inherit" disabled={saving} sx={{ flexShrink: 0 }}>
          {t('common.back')}
        </Button>
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'flex-end' }}>
          <SaveProgress t={t} status={saveStatus} />
        </Box>
        <Tooltip title={t('journal.delete')}>
          <span>
            <IconButton onClick={onDelete} disabled={saving} aria-label={t('journal.delete')}>
              <DeleteOutlineIcon />
            </IconButton>
          </span>
        </Tooltip>
        {primaryAction}
      </Box>

      <Card
        component="article"
        sx={{
          viewTransitionName: 'pj-entry',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minHeight: { xs: 'calc(100vh - 120px)', sm: 420 },
          borderRadius: { xs: 0, sm: '16px' },
          borderWidth: { xs: '1px 0 0', sm: 1 },
          px: { xs: 2.5, sm: 5 },
          py: { xs: 2.5, sm: 4 },
          overflow: 'visible',
        }}
      >
        {isDraft && !isEditing ? (
          <Alert
            severity="info"
            variant="outlined"
            sx={{ mb: 2.5, alignItems: 'center' }}
            action={(
              <Button color="inherit" size="small" onClick={onSave} disabled={saving}>
                {t('journal.save')}
              </Button>
            )}
          >
            {t('journal.draftNotice')}
          </Alert>
        ) : null}

        {isEditing ? (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 2 }}>
            <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale={locale}>
              <TimePicker
                label={t('journal.timeLabel')}
                value={entryTime}
                onChange={(v) => v && onChangeTime(v)}
                slotProps={{ textField: { size: 'small', sx: { width: 150 } } }}
              />
            </LocalizationProvider>
            <MoodPicker t={t} value={draftMood} onChange={onChangeMood} />
          </Box>
        ) : (
          <Typography
            color="text.secondary"
            sx={{ mb: 1, fontSize: '0.95rem', '&::first-letter': { textTransform: 'uppercase' } }}
          >
            {selectedDay.format(t('journal.dayFormat'))}
            {`, ${formatTime(entryTime?.valueOf(), locale)}`}
            {mood ? <Box component="span" sx={{ ml: 1.5, whiteSpace: 'nowrap' }}>{mood.emoji} {mood.label}</Box> : null}
          </Typography>
        )}

        {isEditing ? (
          <InputBase
            value={draftTitle}
            onChange={(e) => onChangeTitle(e.target.value.replace(/\n/gu, ' '))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                focusBodyEditor();
              }
            }}
            placeholder={t('journal.titleLabel')}
            inputProps={{ 'aria-label': t('journal.titleLabel') }}
            autoFocus={isBlank}
            multiline
            fullWidth
            sx={{ ...titleSx, p: 0, color: 'text.primary', '& textarea': { lineHeight: 'inherit' } }}
          />
        ) : (
          <Typography component="h1" sx={{ ...titleSx, color: draftTitle.trim() ? 'text.primary' : 'text.secondary' }}>
            {draftTitle.trim() || t('journal.untitled')}
          </Typography>
        )}

        {isEditing ? (
          <Autocomplete
            multiple
            freeSolo
            options={availableTags || []}
            value={draftTags || []}
            inputValue={tagInputValue}
            sx={{ mt: 1.5 }}
            onInputChange={(_, v) => setTagInputValue(v)}
            onChange={(_, value) => {
              onChangeTags(normalizeTags(value || []));
            }}
            renderTags={(value, getTagProps) =>
              value.map((option, index) => {
                const { key, ...tagProps } = getTagProps({ index });
                return <Chip {...tagProps} key={key} size="small" label={option} sx={tagChipSx} />;
              })
            }
            renderInput={(params) => (
              <TextField
                {...params}
                size="small"
                variant="standard"
                placeholder={draftTags?.length ? '' : t('journal.tagsPlaceholder')}
                fullWidth
                onKeyDown={(e) => {
                  if (e.key === ',' && canAddTag) {
                    e.preventDefault();
                    commitTagFromInput();
                  }
                }}
                inputProps={{ ...params.inputProps, 'aria-label': t('journal.tagsLabel') }}
                InputProps={{
                  ...params.InputProps,
                  endAdornment: (
                    <>
                      {canAddTag ? (
                        <IconButton size="small" onClick={commitTagFromInput} aria-label={t('journal.addTag')} edge="end">
                          <AddIcon fontSize="small" />
                        </IconButton>
                      ) : null}
                      {params.InputProps.endAdornment}
                    </>
                  ),
                }}
              />
            )}
          />
        ) : draftTags?.length ? (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5 }}>
            {draftTags.map((tag) => (
              <Chip key={tag} size="small" label={tag} sx={tagChipSx} />
            ))}
          </Box>
        ) : null}

        <Box
          ref={bodyContainerRef}
          onMouseDown={isEditing ? handleBodyContainerMouseDown : undefined}
          sx={{
            flex: 1,
            display: 'flex',
            mt: 2.5,
            minHeight: isEditing ? 200 : 0,
            fontFamily: readingFont,
            fontSize: { xs: '1.0625rem', sm: '1.125rem' },
            lineHeight: 1.7,
            cursor: isEditing ? 'text' : 'default',
          }}
        >
          <RichTextEditor
            // The link extension is configured once, so each state gets its own editor.
            key={isEditing ? 'edit' : 'read'}
            value={draftBody}
            onChange={isEditing ? onChangeBody : undefined}
            placeholder={isEditing ? t('journal.bodyLabel') : ''}
            ariaLabel={t('journal.bodyLabel')}
            readOnly={!isEditing}
            showToolbar={isEditing}
            autoFocus={isEditing && !isBlank}
          />
        </Box>

        {isEditing ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2, fontVariantNumeric: 'tabular-nums' }}>
            {t('journal.wordCount', { count: wordCount })}
          </Typography>
        ) : null}
      </Card>
    </Box>
  );
}
