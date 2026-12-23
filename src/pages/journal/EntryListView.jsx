import { useRef } from 'react';
import {
  Box,
  Card,
  CardActionArea,
  Chip,
  Fab,
  IconButton,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import dayjs from 'dayjs';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import SwipeRow from '../../components/SwipeRow.jsx';
import { useElasticPull } from '../../hooks/useElasticPull.js';
import { readingFont, tagChipSx } from '../../theme.js';
import ActiveTagStack from './ActiveTagStack.jsx';
import EmptyDay from './EmptyDay.jsx';
import WeekStrip from './WeekStrip.jsx';

/**
 * @typedef {{
 *  id: string,
 *  title: string,
 *  bodyPreviewHtml: string,
 *  timeLabel: string,
 *  tags?: string[],
 *  moodLabel?: string,
 *  moodEmoji?: string,
 *  isDraft?: boolean,
 * }} EntryListItem
 */

function EntrySkeletons() {
  return (
    <Stack spacing={1.5} aria-hidden="true" sx={{ animation: 'pjFadeIn 200ms 140ms ease both' }}>
      {[0, 1].map((i) => (
        <Card key={i} sx={{ p: 2.5 }}>
          <Skeleton width={72} />
          <Skeleton width={i ? '45%' : '65%'} sx={{ fontSize: '1.5rem' }} />
          <Skeleton />
          <Skeleton width="80%" />
        </Card>
      ))}
    </Stack>
  );
}

function EntryCard({ t, entry, isMorphTarget, onOpen, onEdit, onDelete }) {
  return (
    <Card
      sx={{
        position: 'relative',
        viewTransitionName: isMorphTarget ? 'pj-entry' : 'none',
        '& .entryActions': { opacity: 0, transition: 'opacity 140ms ease' },
        '&:hover .entryActions, &:focus-within .entryActions': { opacity: 1 },
        // Touch screens swipe instead; there is no hover to reveal these.
        '@media (hover: none)': { '& .entryActions': { display: 'none' } },
      }}
    >
      <CardActionArea onClick={onOpen} sx={{ p: 2.5, display: 'block' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 28, color: 'text.secondary' }}>
          <Typography component="span" sx={{ fontSize: '0.875rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
            {entry.timeLabel}
          </Typography>
          {entry.moodLabel ? (
            <Typography component="span" sx={{ fontSize: '0.875rem' }}>
              {entry.moodEmoji} {entry.moodLabel}
            </Typography>
          ) : null}
          {entry.isDraft ? (
            <Chip size="small" color="primary" variant="outlined" label={t('journal.draft')} />
          ) : null}
        </Box>

        <Typography
          component="h2"
          sx={{
            fontFamily: readingFont,
            fontSize: '1.35rem',
            fontWeight: 600,
            lineHeight: 1.3,
            mt: 0.5,
            overflowWrap: 'anywhere',
            textWrap: 'pretty',
          }}
        >
          {entry.title}
        </Typography>

        {entry.bodyPreviewHtml ? (
          <Typography
            component="div"
            color="text.secondary"
            sx={{
              fontFamily: readingFont,
              fontSize: '1rem',
              lineHeight: 1.55,
              mt: 0.5,
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              wordBreak: 'break-word',
              '& a': { color: 'inherit', textDecoration: 'underline', pointerEvents: 'none' },
            }}
            dangerouslySetInnerHTML={{ __html: entry.bodyPreviewHtml }}
          />
        ) : null}

        {entry.tags?.length ? (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5 }}>
            {entry.tags.map((tag) => (
              <Chip key={tag} size="small" label={tag} sx={tagChipSx} />
            ))}
          </Box>
        ) : null}
      </CardActionArea>

      <Box className="entryActions" sx={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 0.5 }}>
        <Tooltip title={t('journal.edit')}>
          <IconButton size="small" onClick={onEdit} aria-label={`${t('journal.edit')}: ${entry.title}`}>
            <EditOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={t('journal.delete')}>
          <IconButton size="small" color="error" onClick={onDelete} aria-label={`${t('journal.delete')}: ${entry.title}`}>
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Card>
  );
}

/**
 * @param {{
 *  t: (key: string, options?: object) => string,
 *  selectedDay: import('dayjs').Dayjs,
 *  onSelectDay: (day: import('dayjs').Dayjs) => void,
 *  daysWithEntries?: Set<string>,
 *  isCompact: boolean,
 *  loading: boolean,
 *  entries: EntryListItem[],
 *  morphEntryId: string | null,
 *  removingEntryId: string | null,
 *  activeTags: string[],
 *  onRemoveTag: (tag: string) => void,
 *  onClearTags: () => void,
 *  onCreateEntry: () => void,
 *  onOpenEntry: (id: string) => void,
 *  onEditEntry: (id: string) => void,
 *  onDeleteEntry: (id: string) => void,
 * }} props
 */
export default function EntryListView({
  t,
  selectedDay,
  onSelectDay,
  daysWithEntries,
  isCompact,
  loading,
  entries,
  morphEntryId,
  removingEntryId,
  activeTags,
  onRemoveTag,
  onClearTags,
  onCreateEntry,
  onOpenEntry,
  onEditEntry,
  onDeleteEntry,
}) {
  const contentRef = useRef(null);
  useElasticPull(contentRef);

  const daysFromToday = selectedDay.startOf('day').diff(dayjs().startOf('day'), 'day');
  const relativeDay = {
    '-1': t('journal.yesterday'),
    0: t('journal.today'),
    1: t('journal.tomorrow'),
  }[daysFromToday];

  let content;
  if (loading) {
    content = <EntrySkeletons />;
  } else if (entries.length === 0) {
    content = (
      <EmptyDay
        t={t}
        isFiltered={activeTags.length > 0}
        onCreateEntry={onCreateEntry}
        onClearFilters={onClearTags}
      />
    );
  } else {
    content = (
      <Box>
        {entries.map((entry) => {
          const isRemoving = entry.id === removingEntryId;
          return (
            <Box
              key={entry.id}
              sx={{
                display: 'grid',
                gridTemplateRows: isRemoving ? '0fr' : '1fr',
                opacity: isRemoving ? 0 : 1,
                transition: 'grid-template-rows 240ms ease, opacity 180ms ease',
              }}
            >
              <Box sx={{ minHeight: 0, minWidth: 0, overflow: isRemoving ? 'hidden' : 'visible' }}>
                <Box sx={{ pb: 1.5 }}>
                  <SwipeRow
                    onSwipeRight={{
                      label: t('journal.edit'),
                      icon: <EditOutlinedIcon />,
                      color: 'primary',
                      onAction: () => onEditEntry(entry.id),
                    }}
                    onSwipeLeft={{
                      label: t('journal.delete'),
                      icon: <DeleteOutlineIcon />,
                      color: 'error',
                      onAction: () => onDeleteEntry(entry.id),
                    }}
                  >
                    <EntryCard
                      t={t}
                      entry={entry}
                      isMorphTarget={entry.id === morphEntryId}
                      onOpen={() => onOpenEntry(entry.id)}
                      onEdit={() => onEditEntry(entry.id)}
                      onDelete={() => onDeleteEntry(entry.id)}
                    />
                  </SwipeRow>
                </Box>
              </Box>
            </Box>
          );
        })}
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ display: 'none', textAlign: 'center', py: 1, '@media (hover: none)': { display: 'block' } }}
        >
          {t('journal.swipeHint')}
        </Typography>
      </Box>
    );
  }

  return (
    <>
      <Box ref={contentRef} sx={{ width: '100%', maxWidth: 760, mx: 'auto', px: 2, pt: { xs: 2, md: 4 }, pb: { xs: 12, md: 4 } }}>
        <Box component="header" sx={{ mb: { xs: 1.5, md: 3 } }}>
          <Typography
            component="h1"
            sx={{
              fontFamily: readingFont,
              fontSize: { xs: '1.75rem', md: '2.25rem' },
              fontWeight: 600,
              lineHeight: 1.15,
              letterSpacing: '-0.015em',
              '&::first-letter': { textTransform: 'uppercase' },
            }}
          >
            {selectedDay.format(t('journal.dayFormat'))}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5, '&::first-letter': { textTransform: 'uppercase' } }}>
            {relativeDay || selectedDay.format('YYYY')}
          </Typography>
        </Box>

        {isCompact ? (
          <Box sx={{ mb: 2 }}>
            <WeekStrip t={t} selectedDay={selectedDay} onSelectDay={onSelectDay} daysWithEntries={daysWithEntries} />
          </Box>
        ) : null}

        {activeTags.length ? (
          <Box sx={{ mb: 2 }}>
            <ActiveTagStack t={t} tags={activeTags} onRemove={onRemoveTag} onClear={onClearTags} />
          </Box>
        ) : null}

        <Box key={selectedDay.format('YYYY-MM-DD')} aria-busy={loading}>
          {content}
        </Box>
      </Box>

      {isCompact && !loading && entries.length > 0 ? (
        <Fab
          color="primary"
          variant="extended"
          onClick={onCreateEntry}
          sx={{ position: 'fixed', right: 16, bottom: 'calc(16px + env(safe-area-inset-bottom))', textTransform: 'none' }}
        >
          <AddIcon sx={{ mr: 1 }} />
          {t('journal.createEntry')}
        </Fab>
      ) : null}
    </>
  );
}
