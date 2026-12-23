import { useRef, useState } from 'react';
import { Box, ButtonBase, IconButton } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import dayjs from 'dayjs';
import { rubberBand } from '../../hooks/useElasticPull.js';
import { getDayMarkSx } from './dayStreak.js';

const SWIPE_TO_CHANGE = 56;

/**
 * Week around the selected day, for screens where the calendar is hidden in the
 * drawer. Drag sideways (or use the arrows) to move one week.
 *
 * @param {{
 *  t: (key: string) => string,
 *  selectedDay: import('dayjs').Dayjs,
 *  onSelectDay: (day: import('dayjs').Dayjs) => void,
 *  daysWithEntries?: Set<string>,
 * }} props
 */
export default function WeekStrip({ t, selectedDay, onSelectDay, daysWithEntries }) {
  const [drag, setDrag] = useState(0);
  const startXRef = useRef(null);
  const swipedRef = useRef(false);

  const weekStart = selectedDay.startOf('week');
  const days = Array.from({ length: 7 }, (_, i) => weekStart.add(i, 'day'));
  const today = dayjs();

  const moveWeek = (delta) => onSelectDay(selectedDay.add(delta, 'week'));

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', mx: -1 }}>
      <IconButton size="small" onClick={() => moveWeek(-1)} aria-label={t('journal.previousWeek')}>
        <ChevronLeftIcon />
      </IconButton>

      <Box
        sx={{ flex: 1, minWidth: 0, overflow: 'hidden', touchAction: 'pan-y' }}
        onPointerDown={(e) => {
          swipedRef.current = false;
          startXRef.current = e.pointerType === 'mouse' ? null : e.clientX;
        }}
        onPointerMove={(e) => {
          if (startXRef.current === null) return;
          const dx = e.clientX - startXRef.current;
          if (Math.abs(dx) < 8 && !drag) return;
          if (!swipedRef.current) {
            swipedRef.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
          }
          setDrag(dx);
        }}
        onPointerUp={() => {
          startXRef.current = null;
          setDrag(0);
          if (Math.abs(drag) >= SWIPE_TO_CHANGE) moveWeek(drag > 0 ? -1 : 1);
        }}
        onPointerCancel={() => {
          startXRef.current = null;
          setDrag(0);
        }}
        onClickCapture={(e) => {
          if (!swipedRef.current) return;
          swipedRef.current = false;
          e.stopPropagation();
        }}
      >
        <Box
          key={weekStart.format('YYYY-MM-DD')}
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            transform: drag ? `translateX(${rubberBand(drag, 120)}px)` : 'none',
            transition: drag ? 'none' : 'transform 420ms cubic-bezier(0.2, 1.4, 0.4, 1)',
            animation: 'pjFadeIn 220ms ease both',
          }}
        >
          {days.map((day) => {
            const isSelected = day.isSame(selectedDay, 'day');
            const isToday = day.isSame(today, 'day');
            return (
              <ButtonBase
                key={day.format('YYYY-MM-DD')}
                onClick={() => onSelectDay(day)}
                aria-label={day.format('dddd D MMMM')}
                aria-current={isSelected ? 'date' : undefined}
                sx={{
                  position: 'relative',
                  fontFamily: 'inherit',
                  flexDirection: 'column',
                  gap: 0.25,
                  pt: 0.5,
                  pb: 1.5,
                  ...getDayMarkSx(day, daysWithEntries, { gap: '1px', bottom: 3 }),
                }}
              >
                <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary', textTransform: 'capitalize' }}>
                  {day.format('dd')}
                </Box>
                <Box
                  component="span"
                  sx={{
                    width: 32,
                    height: 32,
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: '50%',
                    fontVariantNumeric: 'tabular-nums',
                    fontWeight: isSelected || isToday ? 700 : 500,
                    color: isSelected ? 'primary.contrastText' : isToday ? 'primary.main' : 'text.primary',
                    bgcolor: isSelected ? 'primary.main' : 'transparent',
                    transition: 'background-color 180ms ease, color 180ms ease',
                  }}
                >
                  {day.format('D')}
                </Box>
              </ButtonBase>
            );
          })}
        </Box>
      </Box>

      <IconButton size="small" onClick={() => moveWeek(1)} aria-label={t('journal.nextWeek')}>
        <ChevronRightIcon />
      </IconButton>
    </Box>
  );
}
