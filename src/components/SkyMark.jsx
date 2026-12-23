import { Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';

const RAYS = Array.from({ length: 8 }, (_, i) => i * 45);

/** Brand mark: a sun by day, a moon in the dark theme. */
export default function SkyMark({ size = 28 }) {
  const theme = useTheme();
  const color = theme.palette.secondary.main;

  return (
    <Box
      component="svg"
      viewBox="0 0 32 32"
      aria-hidden="true"
      sx={{ width: size, height: size, flexShrink: 0, display: 'block' }}
    >
      {theme.palette.mode === 'dark' ? (
        <path d="M21.5 20.6A9.6 9.6 0 0 1 12 6.4a10.2 10.2 0 1 0 13.7 13.2 9.6 9.6 0 0 1-4.2 1Z" fill={color} />
      ) : (
        <>
          <circle cx="16" cy="16" r="6.5" fill={color} />
          {RAYS.map((deg) => (
            <line
              key={deg}
              x1="16"
              y1="5.6"
              x2="16"
              y2="2.8"
              stroke={color}
              strokeWidth="2.4"
              strokeLinecap="round"
              transform={`rotate(${deg} 16 16)`}
            />
          ))}
        </>
      )}
    </Box>
  );
}
