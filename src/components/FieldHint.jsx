import { Box } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

/** Helper text that turns into a confirmation as soon as the value is valid. */
export default function FieldHint({ ok, children }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        color: ok ? 'success.main' : 'inherit',
        transition: 'color 160ms ease',
      }}
    >
      {ok ? <CheckCircleIcon sx={{ fontSize: 16 }} aria-hidden="true" /> : null}
      {children}
    </Box>
  );
}
