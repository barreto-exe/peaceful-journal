import {
  Box,
  Button,
  Chip,
  Divider,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import SearchIcon from '@mui/icons-material/Search';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { PickersDay } from '@mui/x-date-pickers/PickersDay';
import { useMemo, useState } from 'react';
import { getDayMarkSx } from './dayStreak.js';

/**
 * @typedef {import('dayjs').Dayjs} Dayjs
 */

/**
 * @param {import('@mui/x-date-pickers').PickersDayProps<Dayjs> & {
 *  daysWithEntries?: Set<string>,
 * }} props
 */
function EntryDay(props) {
  const {
    day,
    outsideCurrentMonth,
    daysWithEntries,
    ...other
  } = props;

  return (
    <Box sx={{ position: 'relative', ...getDayMarkSx(day, daysWithEntries, { gap: '2px', bottom: 0 }) }}>
      <PickersDay
        day={day}
        outsideCurrentMonth={outsideCurrentMonth}
        {...other}
        sx={[
          other.sx,
          { fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums' },
          outsideCurrentMonth ? { color: 'text.secondary' } : null,
        ]}
      />
    </Box>
  );
}

/**
 * @param {{
 *  t: (key: string) => string,
 *  selectedDay: Dayjs,
 *  onSelectDay: (day: Dayjs) => void,
 *  onToday: () => void,
 *  onCreateEntry: () => void,
 *  locale: string,
 *  daysWithEntries?: Set<string>,
 *  availableTags?: string[],
 *  activeTags?: Set<string>,
 *  onToggleTag?: (tag: string) => void,
 *  onRenameTag?: (tag: string) => void,
 * }} props
 */
export default function JournalDrawer({
  t,
  selectedDay,
  onSelectDay,
  onToday,
  onCreateEntry,
  locale,
  daysWithEntries,
  availableTags,
  activeTags,
  onToggleTag,
  onRenameTag,
}) {
  const [tagQuery, setTagQuery] = useState('');

  const filteredTags = useMemo(() => {
    const tags = Array.isArray(availableTags) ? availableTags : [];
    const q = String(tagQuery || '').trim().toLowerCase();
    if (!q) return tags;
    return tags.filter((tag) => String(tag).toLowerCase().includes(q));
  }, [availableTags, tagQuery]);

  const activeLower = useMemo(() => {
    const set = new Set();
    if (!activeTags) return set;
    for (const t0 of Array.from(activeTags)) {
      const k = String(t0 || '').trim().toLowerCase();
      if (k) set.add(k);
    }
    return set;
  }, [activeTags]);

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ p: 2 }}>
        <Button
          fullWidth
          size="large"
          variant="contained"
          startIcon={<AddIcon />}
          onClick={onCreateEntry}
        >
          {t('journal.createEntry')}
        </Button>

        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale={locale}>
          <DateCalendar
            value={selectedDay}
            onChange={(v) => v && onSelectDay(v)}
            showDaysOutsideCurrentMonth
            sx={{ width: '100%', mt: 2, height: 'auto', maxHeight: 'none', '& .MuiDayCalendar-slideTransition': { minHeight: 240 } }}
            slots={{ day: EntryDay }}
            slotProps={{
              calendarHeader: { sx: { textTransform: 'capitalize' } },
              day: { daysWithEntries },
            }}
          />
        </LocalizationProvider>

        <Button fullWidth onClick={onToday}>
          {t('journal.goToToday')}
        </Button>

        <Divider sx={{ my: 2 }} />

        <Typography variant="subtitle1" component="h2" sx={{ mb: 1, fontWeight: 600 }}>
          {t('journal.tagsLabel')}
        </Typography>

        <TextField
          size="small"
          fullWidth
          value={tagQuery}
          onChange={(e) => setTagQuery(e.target.value)}
          placeholder={t('journal.searchTags')}
          inputProps={{ 'aria-label': t('journal.searchTags') }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />

        <Box sx={{ mt: 1.5, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {filteredTags.length ? (
            filteredTags.map((tag) => {
              const isActive = activeLower.has(String(tag).toLowerCase());
              return (
                <Chip
                  key={tag}
                  label={tag}
                  clickable
                  aria-pressed={isActive}
                  onClick={() => onToggleTag?.(tag)}
                  color={isActive ? 'secondary' : 'default'}
                  variant={isActive ? 'filled' : 'outlined'}
                  onDelete={onRenameTag ? () => onRenameTag(tag) : undefined}
                  deleteIcon={onRenameTag ? <EditIcon aria-label={t('journal.renameTagTitle')} /> : undefined}
                  sx={{ '& .MuiChip-deleteIcon': { fontSize: 18 } }}
                />
              );
            })
          ) : (
            <Typography variant="body2" color="text.secondary">
              {t('journal.noTags')}
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
}
