import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Button } from '@mui/material';

const HOLD_MS = 900;

/**
 * Destructive action that has to be held down. Works with pointer and with
 * Enter/Space; a click synthesised by assistive technology confirms directly.
 */
export default function HoldButton({ onConfirm, children, disabled, ...props }) {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef(null);
  const usedInputRef = useRef(false);

  const cancel = useCallback(() => {
    globalThis.clearTimeout(timerRef.current);
    timerRef.current = null;
    setHolding(false);
  }, []);

  useEffect(() => () => globalThis.clearTimeout(timerRef.current), []);

  const start = () => {
    usedInputRef.current = true;
    if (disabled || timerRef.current) return;
    setHolding(true);
    timerRef.current = globalThis.setTimeout(() => {
      cancel();
      onConfirm();
    }, HOLD_MS);
  };

  const isActionKey = (e) => e.key === 'Enter' || e.key === ' ';

  return (
    <Button
      color="error"
      variant="outlined"
      disabled={disabled}
      {...props}
      onPointerDown={(e) => {
        if (e.button === 0) start();
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onBlur={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (!isActionKey(e)) return;
        e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={(e) => {
        if (isActionKey(e)) cancel();
      }}
      onClick={() => {
        if (!usedInputRef.current) onConfirm();
        usedInputRef.current = false;
      }}
      sx={{ position: 'relative', overflow: 'hidden', touchAction: 'none', userSelect: 'none', WebkitTouchCallout: 'none' }}
    >
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute',
          inset: 0,
          bgcolor: 'error.main',
          opacity: 0.28,
          transformOrigin: 'left',
          transform: holding ? 'scaleX(1)' : 'scaleX(0)',
          // The fill is the feedback, not decoration: keep it under reduced motion.
          transition: `transform ${holding ? HOLD_MS : 180}ms linear !important`,
        }}
      />
      <Box component="span" sx={{ position: 'relative' }}>
        {children}
      </Box>
    </Button>
  );
}
