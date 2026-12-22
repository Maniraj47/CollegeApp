// The Echo matcher: turns a sentence into meaning, then compares meanings.
// Everything runs on the device. Nothing is sent to an AI service.
//
//   sentence -> words -> word pieces -> 256 numbers -> topic chances -> compare
//
// model.json is made by scripts/nlp/train.mjs.
import model from './model.json';
import { classifyIntent, Intent } from './intent';
import { PLACES, STOP_WORDS, tokenize } from './words';

const DIM = 256;
const STOP_WEIGHT = 0.3; // same as scripts/nlp/train.mjs

/** At or above this score two sentences mean the same thing. Chosen on practice sentences, see the tests. */
export const MATCH_SCORE = 0.55;
/** Below this chance we say "not sure" instead of naming a topic. */
const SURE_TOPIC = 0.3;

export type Meaning = {
  intent: Intent;
  /** Name of the topic, or null when unsure. */
  topic: string | null;
  place: string | null;
  time: string | null;
  vector: Float32Array;
  /** Chance of each topic. Adds up to 1. */
  chances: number[];
  words: string[];
};

export type Reason = { topic: string | null; mine: string[]; theirs: string[] };

// ─── Load the model ────────────────────────────────────────────────────────
const toBytes = (base64: string) => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const ROW_OF_PIECE = new Map(model.pieces.split(' ').map((piece, row) => [piece, row]));
const PACKED = toBytes(model.vectors); // two 4-bit numbers per byte
const SCALES = new Float32Array(toBytes(model.scales).buffer);
const WEIGHTS = new Float32Array(toBytes(model.weights).buffer); // per topic: 256 weights and a bias

// ─── Sentence -> numbers ───────────────────────────────────────────────────
/** Cuts an unknown word into known pieces: "calclus" -> "cal" + "##cl" + "##us". */
const splitWord = (word: string): number[] => {
  const rows: number[] = [];
  let from = 0;
  while (from < word.length) {
    let to = word.length;
    let row: number | undefined;
    while (to > from && row === undefined) {
      row = ROW_OF_PIECE.get((from ? '##' : '') + word.slice(from, to));
      if (row === undefined) to -= 1;
    }
    if (row === undefined) return [];
    rows.push(row);
    from = to;
  }
  return rows;
};

const addWord = (sum: Float32Array, word: string) => {
  const weight = STOP_WORDS.has(word) ? STOP_WEIGHT : 1;
  splitWord(word).forEach((row) => {
    for (let i = 0; i < DIM; i += 1) {
      const byte = PACKED[(row * DIM + i) >> 1];
      sum[i] += weight * SCALES[row] * (((i % 2 ? byte >> 4 : byte) & 15) - 8);
    }
  });
};

const embed = (words: string[]) => {
  const sum = new Float32Array(DIM);
  words.forEach((word) => addWord(sum, word));
  const length = Math.hypot(...sum) || 1;
  return sum.map((x) => x / length);
};

const topicScore = (topic: number, vector: Float32Array) => {
  let score = 0;
  for (let i = 0; i < DIM; i += 1) score += WEIGHTS[topic * (DIM + 1) + i] * vector[i];
  return score;
};

const topicChances = (vector: Float32Array) => {
  const scores = model.topics.map((_, k) => topicScore(k, vector) + WEIGHTS[k * (DIM + 1) + DIM]);
  const max = Math.max(...scores);
  const powers = scores.map((s) => Math.exp(s - max));
  const total = powers.reduce((a, b) => a + b, 0);
  return powers.map((p) => p / total);
};

const bestOf = (values: number[]) => values.indexOf(Math.max(...values));

// ─── Details: place and time ───────────────────────────────────────────────
const PLACES_LONGEST_FIRST = [...PLACES].sort((a, b) => b.length - a.length);
const TIME_PATTERN = /\b(?:(?:this|next|every|by|before) )?(?:today|tonight|tomorrow|weekend|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|morning|afternoon|evening|night|week|semester)\b(?: (?:morning|afternoon|evening|night))?|\b\d{1,2}(?::\d{2})? ?(?:am|pm)\b/g;

const findPlace = (words: string[]) => {
  const text = ` ${words.join(' ')} `;
  return PLACES_LONGEST_FIRST.find((place) => text.includes(` ${place} `)) ?? null;
};

const findTime = (text: string) => {
  const found = text.toLowerCase().match(TIME_PATTERN);
  return found ? [...new Set(found)].slice(0, 2).join(', ') : null;
};

// ─── Public functions ──────────────────────────────────────────────────────
export const understand = (text: string): Meaning => {
  const words = tokenize(text);
  const vector = embed(words);
  const chances = topicChances(vector);
  const best = bestOf(chances);
  return {
    intent: classifyIntent(text),
    topic: words.length && chances[best] >= SURE_TOPIC ? model.topics[best] : null,
    place: findPlace(words),
    time: findTime(text),
    vector,
    chances,
    words,
  };
};

/** 0 = nothing in common, 1 = same meaning. */
export const similarity = (a: Meaning, b: Meaning): number => {
  if (!a.words.length || !b.words.length) return 0;
  let words = 0;
  for (let i = 0; i < DIM; i += 1) words += a.vector[i] * b.vector[i];
  const topics = a.chances.reduce((sum, chance, k) => sum + Math.sqrt(chance * b.chances[k]), 0);
  return 0.7 * topics + 0.3 * Math.max(0, words);
};

/** The words that pushed a sentence towards a topic, strongest first. */
const wordsBehind = (meaning: Meaning, topic: number) =>
  [...new Set(meaning.words)]
    .filter((word) => !STOP_WORDS.has(word))
    .map((word) => {
      const one = new Float32Array(DIM);
      addWord(one, word);
      return { word, push: topicScore(topic, one) };
    })
    .filter(({ push }) => push > 0)
    .sort((a, b) => b.push - a.push)
    .slice(0, 3)
    .map(({ word }) => word);

/** Why two sentences match: the shared topic and the words that gave it away. */
export const explain = (mine: Meaning, theirs: Meaning): Reason => {
  const shared = mine.chances.map((chance, k) => Math.sqrt(chance * theirs.chances[k]));
  const topic = bestOf(shared);
  return {
    topic: shared[topic] >= SURE_TOPIC ? model.topics[topic] : null,
    mine: wordsBehind(mine, topic),
    theirs: wordsBehind(theirs, topic),
  };
};

/** A name for a group of sentences. */
export const nameGroup = (meanings: Meaning[]): string => {
  if (!meanings.length) return 'Same thought';
  const average = model.topics.map((_, k) => meanings.reduce((sum, m) => sum + m.chances[k], 0) / meanings.length);
  const best = bestOf(average);
  return average[best] >= SURE_TOPIC ? model.topics[best] : 'Same thought';
};
