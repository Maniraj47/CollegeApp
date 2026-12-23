// Decides, from meaning alone, which room a new line belongs to.
import { Meaning, MATCH_SCORE, similarity, understand } from './echo';

export const VOICES_TO_OPEN = 3; // same as firestore.rules

export type Echo = { id: string; text: string; createdAt: number };
export type Room = { id: string; voices: string[]; helpers: string[]; createdAt: number };
export type Plan =
  | { type: 'join'; roomId: string; as: 'voices' | 'helpers' }
  | { type: 'open'; roomId: string; voices: string[]; helpers: string[] };

// Reading a sentence costs a little time, and lines never change, so do it once.
const cache = new Map<string, Meaning>();
export const meaningOf = (text: string): Meaning => {
  const known = cache.get(text);
  if (known) return known;
  const meaning = understand(text);
  cache.set(text, meaning);
  return meaning;
};

const isOffer = (echo: Echo) => meaningOf(echo.text).intent === 'offer';

/** How well a line fits a room: the average over everyone who shares the problem. */
export const roomScore = (meaning: Meaning, room: Room, echoes: Map<string, Echo>): number => {
  const scores = room.voices.flatMap((id) => {
    const voice = echoes.get(id);
    return voice ? [similarity(meaning, meaningOf(voice.text))] : [];
  });
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
};

/**
 * What should happen to one of my waiting lines:
 * join the best matching room, open a new one, or nothing yet (null).
 */
export const planFor = (mine: Echo, echoes: Echo[], rooms: Room[], myIds: Set<string>): Plan | null => {
  const byId = new Map(echoes.map((e) => [e.id, e]));
  const meaning = meaningOf(mine.text);

  const [bestRoom] = rooms
    .filter((room) => ![...room.voices, ...room.helpers].some((id) => myIds.has(id)))
    .map((room) => ({ room, score: roomScore(meaning, room, byId) }))
    .filter(({ score }) => score >= MATCH_SCORE)
    .sort((a, b) => b.score - a.score);
  if (bestRoom) return { type: 'join', roomId: bestRoom.room.id, as: isOffer(mine) ? 'helpers' : 'voices' };
  if (isOffer(mine)) return null; // An offer waits until people need it.

  const taken = new Set(rooms.flatMap((room) => [...room.voices, ...room.helpers]));
  const waiting = echoes
    .filter((e) => !taken.has(e.id) && !myIds.has(e.id))
    .map((echo) => ({ echo, score: similarity(meaning, meaningOf(echo.text)) }))
    .filter(({ score }) => score >= MATCH_SCORE)
    .sort((a, b) => b.score - a.score)
    .map(({ echo }) => echo);

  // Everyone in a new room must match everyone else, not only me.
  const group = [mine];
  waiting.filter((e) => !isOffer(e)).forEach((echo) => {
    const fitsAll = group.every((g) => similarity(meaningOf(g.text), meaningOf(echo.text)) >= MATCH_SCORE);
    if (group.length < VOICES_TO_OPEN && fitsAll) group.push(echo);
  });
  if (group.length < VOICES_TO_OPEN) return null;

  // Named after its oldest line, so two phones that notice the same group open the same room.
  const [oldest] = [...group].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const helper = waiting.find(isOffer);
  return { type: 'open', roomId: oldest.id, voices: group.map((e) => e.id), helpers: helper ? [helper.id] : [] };
};

/** Lines to try while Echo is still empty. Tapping one only fills the box. */
export const EXAMPLE_LINES = ['Pointers in C make no sense to me', 'The hostel wifi is not working', 'I can help with maths'];

// ─── The meaning map ───────────────────────────────────────────────────────
const hash = (text: string) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 100003, 7);

/** Where the match ring sits, as a share of the map's half-width. */
export const MATCH_RING = 0.52;
// Turning by this much each time never lands on the same spot twice (sunflower seeds do it too).
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Position of a line on the map, from -1 to 1. The centre is the sentence being typed:
 * the closer the meaning, the closer the dot. Inside the ring means "same meaning".
 * `index` counts lines from the oldest, so a new line does not move the others.
 */
export const placeOnMap = (index: number, score: number | null): { x: number; y: number } => {
  const angle = index * GOLDEN_ANGLE;
  let distance = 0.72 + (index % 3) * 0.1; // resting place while nobody types
  if (score !== null) {
    distance = score >= MATCH_SCORE
      ? MATCH_RING - 0.06 - ((score - MATCH_SCORE) / (1 - MATCH_SCORE)) * 0.26
      : 0.94 - (score / MATCH_SCORE) * (0.94 - MATCH_RING - 0.06);
  }
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
};

const MOODS = 'Calm Brave Quiet Sunny Clever Gentle Swift Lucky Bright Kind Bold Happy Curious Mellow Witty Humble'.split(' ');
const ANIMALS = 'Otter Owl Panda Tiger Koala Heron Dolphin Fox Turtle Falcon Rabbit Deer Penguin Lynx Robin Bear Seal Crane Gecko Bison'.split(' ');

/** A stand-in name for a line's writer. It comes from the line's id, so it says nothing about the person. */
export const nickname = (echoId: string) =>
  `${MOODS[hash(echoId) % MOODS.length]} ${ANIMALS[hash(`${echoId}n`) % ANIMALS.length]}`;

/** People in danger need a person, not a match. These lines are never posted. */
export const needsUrgentCare = (text: string) =>
  /\b(suicid\w*|kill(ing)? my ?self|end(ing)? my life|want to die|dont want to live|self harm\w*|hurt(ing)? my ?self|cut(ting)? my ?self|no reason to live|better off dead)\b/
    .test(text.toLowerCase().replace(/['’`]/g, '').replace(/-/g, ' '));
