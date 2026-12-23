import { useEffect, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { burstFrom } from '../../utils/burst.js';

const STEPS = ['writing', 'copied', 'saved'];

/**
 * Where the text is right now, as three joined steps:
 * writing -> safety copy stored -> saved in the journal.
 *
 * @param {{
 *  t: (key: string) => string,
 *  status: 'clean' | 'writing' | 'copied' | 'saved' | 'error',
 * }} props
 */
export default function SaveProgress({ t, status }) {
  const theme = useTheme();
  const lastDotRef = useRef(null);
  const { primary, secondary, success } = theme.palette;

  useEffect(() => {
    if (status !== 'saved') return;
    burstFrom(lastDotRef.current, [secondary.main, primary.main, success.main]);
    // Only the change of status triggers it, not a theme change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const isError = status === 'error';
  const current = STEPS.indexOf(status);
  const color = status === 'saved' ? 'success.main' : 'secondary.main';

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        minWidth: 0,
        visibility: status === 'clean' ? 'hidden' : 'visible',
      }}
    >
      <Box aria-hidden="true" sx={{ display: isError ? 'none' : 'flex', alignItems: 'center', flexShrink: 0 }}>
        {STEPS.map((step, index) => {
          const isDone = index <= current;
          return (
            <Box key={step} sx={{ display: 'flex', alignItems: 'center' }}>
              {index > 0 ? (
                <Box sx={{ position: 'relative', width: 14, height: 2, bgcolor: 'divider' }}>
                  <Box
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      bgcolor: color,
                      transformOrigin: 'left',
                      transform: isDone ? 'scaleX(1)' : 'scaleX(0)',
                      transition: 'transform 260ms ease',
                    }}
                  />
                </Box>
              ) : null}
              <Box
                ref={index === STEPS.length - 1 ? lastDotRef : undefined}
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: isDone ? color : 'divider',
                  transition: 'background-color 200ms 160ms ease',
                }}
              />
            </Box>
          );
        })}
      </Box>
      <Typography
        role="status"
        variant="body2"
        noWrap
        sx={{ color: isError ? 'error.main' : 'text.secondary' }}
      >
        {status === 'clean' ? '' : t(`journal.progress.${status}`)}
      </Typography>
    </Box>
  );
}
