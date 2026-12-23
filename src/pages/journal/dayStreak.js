import { formatDateKey } from '../../data/journalDb.js';

/**
 * Styles for the mark under a day that has entries. Consecutive days are joined
 * into one line, so a run of writing reads as a single stretch.
 *
 * @param {import('dayjs').Dayjs} day
 * @param {Set<string> | undefined} daysWithEntries
 * @param {{ gap: string, bottom: number }} layout - `gap`: how far the line must reach outside the cell
 */
export function getDayMarkSx(day, daysWithEntries, { gap, bottom }) {
  const has = (d) => Boolean(daysWithEntries?.has(formatDateKey(d.toDate())));
  if (!has(day)) return null;

  const joinsPrevious = has(day.subtract(1, 'day'));
  const joinsNext = has(day.add(1, 'day'));

  return {
    '&::after': {
      content: '""',
      position: 'absolute',
      bottom,
      height: 4,
      left: joinsPrevious ? `-${gap}` : 'calc(50% - 4px)',
      right: joinsNext ? `-${gap}` : 'calc(50% - 4px)',
      borderRadius: `${joinsPrevious ? 0 : 4}px ${joinsNext ? 0 : 4}px ${joinsNext ? 0 : 4}px ${joinsPrevious ? 0 : 4}px`,
      bgcolor: 'secondary.main',
      pointerEvents: 'none',
    },
  };
}
