const MOODS = [
  { key: 'terrible', emoji: '😢', labelKey: 'journal.moodTerrible' },
  { key: 'gloomy', emoji: '🙁', labelKey: 'journal.moodGloomy' },
  { key: 'fine', emoji: '😐', labelKey: 'journal.moodFine' },
  { key: 'good', emoji: '🙂', labelKey: 'journal.moodGood' },
  { key: 'great', emoji: '😄', labelKey: 'journal.moodGreat' },
];

/** @param {(key: string) => string} t */
export function getMoodOptions(t) {
  return MOODS.map(({ key, emoji, labelKey }) => ({ key, emoji, label: t(labelKey) }));
}

/**
 * @param {unknown} moodKey
 * @param {(key: string) => string} t
 */
export function getMood(moodKey, t) {
  return getMoodOptions(t).find((m) => m.key === moodKey) || null;
}
