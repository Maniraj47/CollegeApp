import { explain, MATCH_SCORE, nameGroup, similarity, understand } from '../src/nlp/echo';
import { EASY_GROUPS, FINAL_GROUPS, HARD_GROUPS, INTENTS } from './data/echoSentences';

// Run with ECHO_REPORT=1 to print the scores and every wrong pair.
const print = (text: string) => { if (process.env.ECHO_REPORT) process.stdout.write(`${text}\n`); };

/** Compares every sentence with every other one and counts right and wrong matches. */
const measure = (name: string, groups: string[][]) => {
  const items = groups.flatMap((group, id) => group.map((text) => ({ id, text, meaning: understand(text) })));
  const count = { hit: 0, missed: 0, wrong: 0 };
  const mistakes: string[] = [];
  items.forEach((a, i) => items.slice(i + 1).forEach((b) => {
    const score = similarity(a.meaning, b.meaning);
    const matched = score >= MATCH_SCORE;
    const same = a.id === b.id;
    if (matched && same) count.hit += 1;
    if (!matched && same) count.missed += 1;
    if (matched && !same) count.wrong += 1;
    if (matched !== same) mistakes.push(`  ${score.toFixed(2)} ${same ? 'missed' : 'WRONG '} ${a.text} | ${b.text}`);
  }));
  const precision = count.hit / (count.hit + count.wrong);
  const recall = count.hit / (count.hit + count.missed);
  print(`${name}: ${(precision * 100).toFixed(0)}% of matches are right, ${(recall * 100).toFixed(0)}% of true pairs found\n${mistakes.join('\n')}`);
  return { precision, recall };
};

describe('Echo NLP', () => {
  test('matches easy sentences', () => {
    const { precision, recall } = measure('EASY', EASY_GROUPS);
    expect(precision).toBeGreaterThanOrEqual(0.9);
    expect(recall).toBeGreaterThanOrEqual(0.7);
  });

  test('matches hard sentences', () => {
    const { precision } = measure('HARD', HARD_GROUPS);
    expect(precision).toBeGreaterThanOrEqual(0.7);
  });

  test('matches sentences it was never tuned on', () => {
    const { precision } = measure('FINAL', FINAL_GROUPS);
    expect(precision).toBeGreaterThanOrEqual(0.65); // measured: 0.68
  });

  test('tells needs, offers and problems apart', () => {
    const wrong = INTENTS.filter(({ text, intent }) => understand(text).intent !== intent);
    print(`INTENT: ${INTENTS.length - wrong.length}/${INTENTS.length}`);
    expect(1 - wrong.length / INTENTS.length).toBeGreaterThanOrEqual(0.8);
  });

  test('rarely mistakes a need or a problem for an offer', () => {
    const lines = [EASY_GROUPS, HARD_GROUPS, FINAL_GROUPS].flat(2);
    const wrong = lines.filter((text) => understand(text).intent === 'offer');
    print(`READ AS OFFER BY MISTAKE: ${wrong.length}/${lines.length}`);
    expect(wrong.length / lines.length).toBeLessThan(0.08);
  });

  test('explains a match that shares no words', () => {
    const a = understand('pointers in C make no sense to me');
    const b = understand('I keep failing the memory address questions');
    const reason = explain(a, b);
    expect(similarity(a, b)).toBeGreaterThanOrEqual(MATCH_SCORE);
    expect(reason.topic).toBe('C Programming');
    expect(reason.mine).toContain('pointers');
    expect(reason.theirs).toContain('memory');
    expect(nameGroup([a, b])).toBe('C Programming');
  });

  test('reads place and time, and survives built-in names and empty text', () => {
    const ride = understand('need a cab to the airport on Friday evening');
    expect(ride.place).toBe('airport');
    expect(ride.time).toContain('friday');
    expect(understand('constructor').chances.some(Number.isNaN)).toBe(false);
    expect(similarity(understand(''), understand('!!!'))).toBe(0);
  });
});
