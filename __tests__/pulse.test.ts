import { dayText, PULSE_DAYS, pulseOf, topicDetails, trendText } from '../src/nlp/pulse';
import { understand } from '../src/nlp/echo';
import { EASY_GROUPS, FINAL_GROUPS } from './data/echoSentences';

const DAY = 24 * 60 * 60 * 1000;
const NOW = 100 * DAY;
let id = 0;
const said = (text: string, daysAgo: number) => {
  id += 1;
  return { id: `e${id}`, text, createdAt: NOW - daysAgo * DAY };
};

const campus = [
  said('hostel wifi is very slow', 0.1),
  said('wifi not working in hostel', 1.5),
  said('internet keeps dropping in my hostel room', 2.5),
  said('the wifi is down again', 6.5),
  said('wifi is so slow today', 8.5),
  said('mess food is terrible', 1),
  said('the food in the mess is cold', 3),
  said('found a hair in my mess food', 4),
  said('mess food is bad', 8),
  said('the mess serves stale food', 9),
  said('food in the mess has no taste', 10),
  said('I can fix wifi routers', 1),
  said('my dog is sick', 1),
  said('wifi was dead for days', 20),
];

describe('Campus Pulse', () => {
  const pulse = pulseOf(campus, NOW);

  test('ranks topics by lines this week and compares with the week before', () => {
    expect(pulse.topics).toEqual([
      { topic: 'Wifi', count: 4, before: 1, helpers: 1, place: 'hostel' },
      { topic: 'Food', count: 3, before: 3, helpers: 0, place: 'mess' },
    ]);
    expect(pulse.growing?.topic).toBe('Wifi');
  });

  test('hides small topics and lines older than two weeks', () => {
    expect(pulse.hidden).toBe(1); // the dog
    expect(pulse.thisWeek + pulse.lastWeek).toBe(campus.length - 1);
    expect(pulse.days).toHaveLength(PULSE_DAYS);
    expect(pulse.days[PULSE_DAYS - 1]).toBe(1);
  });

  test('gives out no line and no id', () => {
    const shown = JSON.stringify(pulse);
    campus.forEach((line) => {
      expect(shown).not.toContain(line.text);
      expect(shown).not.toContain(`"${line.id}"`);
    });
  });

  test('copes with nothing said, and with a clock that runs behind', () => {
    expect(pulseOf([], NOW)).toMatchObject({ thisWeek: 0, topics: [], growing: null, hidden: 0 });
    expect(pulseOf([said('hostel wifi is slow', -0.01)], NOW).thisWeek).toBe(1);
  });

  test('says it in plain words', () => {
    expect(trendText(4, 1)).toBe('▲ 3 more than the week before');
    expect(trendText(1, 4)).toBe('▼ 3 fewer than the week before');
    expect(trendText(3, 0)).toBe('New this week');
    expect(topicDetails(pulse.topics[1])).toBe('Same as the week before · often about the mess · nobody offers help yet');
    expect([dayText(0), dayText(PULSE_DAYS - 1)]).toEqual(['13 to 14 days ago', 'Last 24 hours']);
  });

  // Run with ECHO_REPORT=1 to print the scores.
  test.each([['EASY', EASY_GROUPS, 0.7], ['FINAL', FINAL_GROUPS, 0.5]])('puts lines that mean the same under one topic (%s)', (name, groups, least) => {
    const together = groups.map((group) => {
      const found = group.map((text) => understand(text).topic);
      return Math.max(...found.map((topic) => (topic ? found.filter((other) => other === topic).length : 0)));
    });
    const share = together.reduce((a, b) => a + b, 0) / groups.flat().length;
    if (process.env.ECHO_REPORT) process.stdout.write(`${name}: ${(share * 100).toFixed(0)}% of lines under their group's topic\n`);
    expect(share).toBeGreaterThanOrEqual(least);
  });
});
