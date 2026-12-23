import { useState } from 'react';
import { Box, Button, Chip, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import FilterListIcon from '@mui/icons-material/FilterList';

/**
 * Active tag filters. Two or more pile up like cards; the pile fans out on
 * hover, focus or tap so each one can be removed.
 *
 * @param {{ t: (key: string, options?: object) => string, tags: string[], onRemove: (tag: string) => void, onClear: () => void }} props
 */
export default function ActiveTagStack({ t, tags, onRemove, onClear }) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);

  if (tags.length === 0) return null;
  const isOpen = tags.length === 1 || pinned || hovered;

  return (
    <Box
      role="group"
      aria-label={t('journal.activeFilters', { count: tags.length })}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setPinned(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPinned(false);
      }}
      sx={{ display: 'flex', alignItems: 'center', flexWrap: isOpen ? 'wrap' : 'nowrap', rowGap: 1, minHeight: 40 }}
    >
      <FilterListIcon fontSize="small" sx={{ color: 'text.secondary', mr: 1 }} />
      {tags.map((tag, index) => {
        // Piled up, only the first one is readable; the rest show their edge.
        const isBehind = !isOpen && index > 0;
        return (
          <Chip
            key={tag}
            label={tag}
            onClick={isOpen ? undefined : () => setPinned(true)}
            onDelete={isOpen ? () => onRemove(tag) : undefined}
            deleteIcon={<CloseIcon aria-label={t('journal.removeFilter', { tag })} />}
            sx={{
              zIndex: tags.length - index,
              bgcolor: 'secondary.main',
              color: 'secondary.contrastText',
              fontWeight: 600,
              boxShadow: (theme) => `0 0 0 2px ${theme.palette.background.default}`,
              '& .MuiChip-deleteIcon, & .MuiChip-deleteIcon:hover': { color: 'inherit' },
              maxWidth: isBehind ? 44 : 240,
              '& .MuiChip-label': { opacity: isBehind ? 0 : 1, transition: 'opacity 160ms ease' },
              ml: index === 0 ? 0 : isOpen ? 0.75 : '-34px',
              transition: 'margin 260ms cubic-bezier(0.2, 1.2, 0.4, 1), max-width 260ms ease',
            }}
          />
        );
      })}
      {isOpen ? null : (
        <Typography variant="body2" color="text.secondary" sx={{ ml: 1, fontWeight: 600 }}>
          +{tags.length - 1}
        </Typography>
      )}
      <Button size="small" onClick={onClear} sx={{ ml: 1, flexShrink: 0 }}>
        {t('journal.clearFilters')}
      </Button>
    </Box>
  );
}
