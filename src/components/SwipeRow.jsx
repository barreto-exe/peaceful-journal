import { useRef, useState } from 'react';
import { Box } from '@mui/material';
import { rubberBand } from '../hooks/useElasticPull.js';

const THRESHOLD = 88;
const MAX_OFFSET = 120;

/**
 * @typedef {{ label: string, icon: import('react').ReactNode, color: 'primary' | 'error', onAction: () => void }} SwipeAction
 */

/**
 * Touch row that runs an action when swiped past a threshold.
 * Every action here must also be reachable without the gesture.
 *
 * @param {{ onSwipeRight: SwipeAction, onSwipeLeft: SwipeAction, children: import('react').ReactNode }} props
 */
export default function SwipeRow({ onSwipeRight, onSwipeLeft, children }) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef(null);
  const movedRef = useRef(false);

  const action = offset > 0 ? onSwipeRight : onSwipeLeft;
  const isArmed = Math.abs(offset) >= THRESHOLD;

  const reset = () => {
    startRef.current = null;
    setDragging(false);
    setOffset(0);
  };

  return (
    <Box
      sx={{ position: 'relative', borderRadius: '16px', touchAction: 'pan-y' }}
      onPointerDown={(e) => {
        movedRef.current = false;
        if (e.pointerType === 'mouse' || !e.isPrimary) return;
        startRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const start = startRef.current;
        if (!start) return;
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (!dragging) {
          if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
          setDragging(true);
          movedRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }
        // Follows the finger up to the threshold, then resists.
        const extra = Math.abs(dx) - THRESHOLD;
        const distance = extra > 0 ? THRESHOLD + rubberBand(extra, MAX_OFFSET - THRESHOLD) : Math.abs(dx);
        setOffset(Math.sign(dx) * distance);
      }}
      onPointerUp={() => {
        const run = dragging && isArmed ? action.onAction : null;
        reset();
        run?.();
      }}
      onPointerCancel={reset}
      onClickCapture={(e) => {
        // The click that ends a swipe must not open the entry.
        if (!movedRef.current) return;
        movedRef.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {offset !== 0 ? (
        <Box
          aria-hidden="true"
          sx={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            display: 'flex',
            alignItems: 'center',
            justifyContent: offset > 0 ? 'flex-start' : 'flex-end',
            px: 2.5,
            bgcolor: isArmed ? `${action.color}.main` : 'action.selected',
            color: isArmed ? `${action.color}.contrastText` : `${action.color}.main`,
            transition: 'background-color 140ms ease, color 140ms ease',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              fontSize: '0.8rem',
              fontWeight: 600,
              transform: isArmed ? 'scale(1.12)' : 'scale(1)',
              transition: 'transform 180ms cubic-bezier(0.2, 1.6, 0.4, 1)',
            }}
          >
            {action.icon}
            {action.label}
          </Box>
        </Box>
      ) : null}

      <Box
        sx={{
          position: 'relative',
          transform: offset ? `translateX(${offset}px)` : 'none',
          transition: dragging ? 'none' : 'transform 320ms cubic-bezier(0.2, 1.2, 0.4, 1)',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
