// Campus Pulse: adds up what many Echo lines are about. Works on topics only, never on people.
import { Echo, meaningOf, VOICES_TO_OPEN } from './rooms';

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7;
/** This week, and the week before to compare with. */
export const PULSE_DAYS = 2 * WEEK;
export const PULSE_SPAN = PULSE_DAYS * DAY;
/** Smaller topics stay hidden, so that no single student stands out. */
export const LINES_TO_SHOW = VOICES_TO_OPEN;

export type PulseTopic = {
  topic: string;
  /** Lines that need something or report a problem, in the last 7 days. */
  count: number;
  /** The same, in the 7 days before. */
  before: number;
  /** Lines this week from students who can help. */
  helpers: number;
  /** Named in at least half of this week's lines. */
  place: string | null;
};

export type Pulse = {
  /** Lines per day, oldest first. The last one is the last 24 hours. */
  days: number[];
  thisWeek: number;
  lastWeek: number;
  /** Most lines first. */
  topics: PulseTopic[];
  /** Grew the most since the week before. */
  growing: PulseTopic | null;
  /** This week's lines in topics too small to show, or with no clear topic. */
  hidden: number;
};

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

const commonPlace = (places: (string | null)[]) => {
  const [place] = places.filter((p) => p && places.filter((other) => other === p).length * 2 >= places.length);
  return place ?? null;
};

export const pulseOf = (echoes: Echo[], now: number): Pulse => {
  const lines = echoes
    // A phone's clock can run a little behind the server's
    .map((echo) => ({ ...meaningOf(echo.text), age: Math.max(0, Math.floor((now - echo.createdAt) / DAY)) }))
    .filter(({ age }) => age < PULSE_DAYS);
  const days = Array.from({ length: PULSE_DAYS }, (_, i) => lines.filter(({ age }) => age === PULSE_DAYS - 1 - i).length);
  const voices = lines.filter(({ intent }) => intent !== 'offer');

  const names = [...new Set(voices.flatMap(({ topic }) => (topic ? [topic] : [])))];
  const topics = names.map((topic): PulseTopic => {
    const mine = voices.filter((line) => line.topic === topic);
    const recent = mine.filter(({ age }) => age < WEEK);
    return {
      topic,
      count: recent.length,
      before: mine.length - recent.length,
      helpers: lines.filter((line) => line.topic === topic && line.intent === 'offer' && line.age < WEEK).length,
      place: commonPlace(recent.map(({ place }) => place)),
    };
  }).filter(({ count }) => count >= LINES_TO_SHOW)
    .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));

  const [fastest] = [...topics].sort((a, b) => (b.count - b.before) - (a.count - a.before));
  return {
    days,
    thisWeek: sum(days.slice(WEEK)),
    lastWeek: sum(days.slice(0, WEEK)),
    topics,
    growing: fastest && fastest.count > fastest.before ? fastest : null,
    hidden: voices.filter(({ age }) => age < WEEK).length - sum(topics.map(({ count }) => count)),
  };
};

// ─── Words for the screen ──────────────────────────────────────────────────
export const linesText = (count: number) => `${count} ${count === 1 ? 'line' : 'lines'}`;

export const trendText = (count: number, before: number) => {
  if (count === before) return 'Same as the week before';
  if (!before) return 'New this week';
  return count > before ? `▲ ${count - before} more than the week before` : `▼ ${before - count} fewer than the week before`;
};

export const topicDetails = ({ count, before, helpers, place }: PulseTopic) => [
  trendText(count, before),
  ...(place ? [`often about the ${place}`] : []),
  helpers ? `${helpers} can help` : 'nobody offers help yet',
].join(' · ');

export const dayText = (index: number) => {
  const ago = PULSE_DAYS - 1 - index;
  return ago ? `${ago} to ${ago + 1} days ago` : 'Last 24 hours';
};
