import { Box, ButtonBase, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { burstFrom } from '../../utils/burst.js';
import { getMood, getMoodOptions } from './moods.js';

/**
 * @param {{ t: (key: string) => string, value: string, onChange: (mood: string) => void }} props
 */
export default function MoodPicker({ t, value, onChange }) {
  const theme = useTheme();
  const { secondary, primary } = theme.palette;

  return (
    <Box role="group" aria-label={t('journal.moodLabel')} sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
      {getMoodOptions(t).map((mood) => {
        const isSelected = value === mood.key;
        return (
          <ButtonBase
            key={mood.key}
            aria-pressed={isSelected}
            aria-label={mood.label}
            title={mood.label}
            onClick={(e) => {
              onChange(isSelected ? '' : mood.key);
              if (!isSelected) burstFrom(e.currentTarget, [secondary.main, primary.main]);
            }}
            sx={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              fontSize: 24,
              lineHeight: 1,
              bgcolor: isSelected ? alpha(secondary.main, 0.28) : 'transparent',
              filter: value && !isSelected ? 'grayscale(0.7)' : 'none',
              opacity: value && !isSelected ? 0.65 : 1,
              transition: 'background-color 160ms ease, opacity 160ms ease, transform 220ms cubic-bezier(0.2, 1.7, 0.4, 1)',
              transform: isSelected ? 'scale(1.08)' : 'none',
              '@media (hover: hover)': { '&:hover': { opacity: 1, filter: 'none', transform: 'scale(1.12)' } },
            }}
          >
            {mood.emoji}
          </ButtonBase>
        );
      })}
      <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>
        {getMood(value, t)?.label || t('journal.moodPrompt')}
      </Typography>
    </Box>
  );
}
