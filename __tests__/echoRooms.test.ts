import { Echo, needsUrgentCare, planFor, Room } from '../src/nlp/rooms';
import { EASY_GROUPS, FINAL_GROUPS } from './data/echoSentences';

const echo = (id: string, text: string): Echo => ({ id, text, createdAt: Number(id.slice(1)) });
const pointers = [
  echo('e1', 'pointers in C make no sense to me'),
  echo('e2', 'I keep failing the memory address questions'),
  echo('e3', 'malloc is so confusing'),
];

describe('Echo rooms', () => {
  test('waits for a third voice, then opens one room with a helper', () => {
    expect(planFor(pointers[1], pointers.slice(0, 2), [], new Set(['e2']))).toBeNull();
    const everyone = [...pointers, echo('e4', 'I can teach C programming'), echo('e5', 'mess food is terrible')];
    expect(planFor(pointers[2], everyone, [], new Set(['e3']))).toEqual({
      type: 'open', roomId: 'e1', voices: expect.arrayContaining(['e1', 'e2', 'e3']), helpers: ['e4'],
    });
  });

  test('joins an open room, as a voice or as a helper', () => {
    const room: Room = { id: 'e1', voices: ['e1', 'e2', 'e3'], helpers: [], createdAt: 1 };
    const voice = echo('e6', 'pointer questions always beat me');
    const helper = echo('e7', 'happy to teach pointers in C');
    const all = [...pointers, voice, helper];
    expect(planFor(voice, all, [room], new Set(['e6']))).toEqual({ type: 'join', roomId: 'e1', as: 'voices' });
    expect(planFor(helper, all, [room], new Set(['e7']))).toEqual({ type: 'join', roomId: 'e1', as: 'helpers' });
  });

  test('one person cannot fill a room alone', () => {
    expect(planFor(pointers[0], pointers, [], new Set(['e1', 'e2', 'e3']))).toBeNull();
  });

  test.each([['EASY', EASY_GROUPS], ['FINAL', FINAL_GROUPS]])('opens mostly pure rooms when a whole campus talks (%s)', (name, groups) => {
    // Everybody posts one line, in mixed order, and each line is handled like the app does.
    const lines = groups.flatMap((group, g) => group.map((text, i) => ({ text, g, order: (i * 100 + g * 37) % 211 + i * 211 })))
      .sort((a, b) => a.order - b.order)
      .map((line, i) => ({ ...echo(`e${i + 1}`, line.text), g: line.g }));
    const rooms: Room[] = [];
    lines.forEach((line, i) => {
      const plan = planFor(line, lines.slice(0, i + 1), rooms, new Set([line.id]));
      if (plan?.type === 'open') rooms.push({ id: plan.roomId, voices: [...plan.voices], helpers: plan.helpers, createdAt: i });
      if (plan?.type === 'join') rooms.find((r) => r.id === plan.roomId)![plan.as].push(line.id);
    });
    const groupOf = new Map(lines.map((l) => [l.id, l.g]));
    let fits = 0;
    let total = 0;
    rooms.forEach((room) => {
      const gs = [...room.voices, ...room.helpers].map((id) => groupOf.get(id)!);
      const main = Math.max(...gs.map((g) => gs.filter((x) => x === g).length));
      fits += main;
      total += gs.length;
      if (process.env.ECHO_REPORT) process.stdout.write(`${name} room ${main}/${gs.length}: ${[...room.voices, ...room.helpers].map((id) => lines.find((l) => l.id === id)!.text).join(' | ')}\n`);
    });
    expect(rooms.length).toBeGreaterThan(2);
    expect(fits / total).toBeGreaterThanOrEqual(0.75);
  });

  test('sends people in danger to real help', () => {
    ['I want to die', 'thinking about suicide', "I don't want to live anymore"].forEach((t) => expect(needsUrgentCare(t)).toBe(true));
    ['this maths paper will kill me', 'my phone died', 'dying of hunger'].forEach((t) => expect(needsUrgentCare(t)).toBe(false));
  });
});
