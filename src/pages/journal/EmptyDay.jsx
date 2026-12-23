import { Box, Button, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import { readingFont } from '../../theme.js';

const rise = {
  '@keyframes pjSunrise': {
    from: { transform: 'translateY(46px)' },
    to: { transform: 'translateY(0)' },
  },
  '@keyframes pjRays': {
    from: { opacity: 0, transform: 'scale(0.7)' },
    to: { opacity: 1, transform: 'scale(1)' },
  },
};

/** A sun coming up over the horizon (a moon, at night). */
function Horizon() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { secondary, primary, divider } = theme.palette;

  return (
    <Box
      component="svg"
      viewBox="0 0 200 96"
      aria-hidden="true"
      sx={{ ...rise, width: 200, height: 96, display: 'block', mx: 'auto', mb: 2 }}
    >
      <defs>
        <clipPath id="pj-horizon">
          <rect x="0" y="0" width="200" height="76" />
        </clipPath>
      </defs>
      <g clipPath="url(#pj-horizon)">
        {isDark ? null : (
          <Box
            component="g"
            sx={{
              transformOrigin: '100px 72px',
              animation: 'pjRays 700ms 420ms cubic-bezier(0.2, 1.3, 0.4, 1) both',
            }}
          >
            {[-72, -48, -24, 0, 24, 48, 72].map((deg) => (
              <line
                key={deg}
                x1="100"
                y1="32"
                x2="100"
                y2="21"
                stroke={secondary.main}
                strokeWidth="4"
                strokeLinecap="round"
                transform={`rotate(${deg} 100 72)`}
              />
            ))}
          </Box>
        )}
        <Box component="g" sx={{ animation: 'pjSunrise 900ms cubic-bezier(0.2, 0.9, 0.3, 1) both' }}>
          {isDark ? (
            <path d="M116 52a26 26 0 0 1-22-38 27 27 0 1 0 36 35 26 26 0 0 1-14 3Z" fill={secondary.main} />
          ) : (
            <circle cx="100" cy="72" r="30" fill={secondary.main} />
          )}
        </Box>
      </g>
      <line x1="24" y1="78" x2="176" y2="78" stroke={primary.main} strokeWidth="4" strokeLinecap="round" />
      <line x1="56" y1="89" x2="144" y2="89" stroke={divider} strokeWidth="4" strokeLinecap="round" />
    </Box>
  );
}

/**
 * @param {{
 *  t: (key: string) => string,
 *  isFiltered: boolean,
 *  onCreateEntry: () => void,
 *  onClearFilters: () => void,
 * }} props
 */
export default function EmptyDay({ t, isFiltered, onCreateEntry, onClearFilters }) {
  return (
    <Box
      sx={{
        textAlign: 'center',
        px: 3,
        py: { xs: 5, sm: 7 },
        // The new entry opens out of this space, as it does from a card.
        viewTransitionName: 'pj-entry',
        animation: 'pjFadeIn 260ms ease both',
      }}
    >
      {isFiltered ? null : <Horizon />}
      <Typography component="p" sx={{ fontFamily: readingFont, fontSize: '1.35rem', fontWeight: 600 }}>
        {t(isFiltered ? 'journal.noMatchesTitle' : 'journal.noEntriesTitle')}
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2.5, textWrap: 'balance' }}>
        {t(isFiltered ? 'journal.noMatchesBody' : 'journal.noEntriesBody')}
      </Typography>
      {isFiltered ? (
        <Button variant="outlined" onClick={onClearFilters}>
          {t('journal.clearFilters')}
        </Button>
      ) : (
        <Button variant="contained" startIcon={<AddIcon />} onClick={onCreateEntry}>
          {t('journal.createEntry')}
        </Button>
      )}
    </Box>
  );
}
