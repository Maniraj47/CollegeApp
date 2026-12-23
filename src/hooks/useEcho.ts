import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { explain, MATCH_SCORE, nameGroup, similarity, understand } from '../nlp/echo';
import { Echo, meaningOf, planFor, Room, roomScore, VOICES_TO_OPEN } from '../nlp/rooms';
import { carryOut, watchEchoes, watchMyEchoIds, watchRooms } from '../services/echo';

const DAY = 24 * 60 * 60 * 1000;
const MAP_DAYS = 14;

/** Live Echo data for the signed-in student. Also moves their waiting lines into rooms. */
export const useEcho = (uid: string | undefined, draft: string) => {
  const [echoes, setEchoes] = useState<Echo[] | null>(null);
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [myIds, setMyIds] = useState<Set<string> | null>(null);
  const [failed, setFailed] = useState(false);
  const tried = useRef(new Set<string>());

  useEffect(() => {
    if (!uid) return undefined;
    const onError = (err: Error) => {
      console.warn('[Echo] could not load:', err.message);
      setFailed(true);
    };
    const stops = [watchEchoes(setEchoes, onError), watchRooms(setRooms, onError), watchMyEchoIds(uid, setMyIds, onError)];
    return () => stops.forEach((stop) => stop());
  }, [uid]);

  const byId = useMemo(() => new Map((echoes ?? []).map((e) => [e.id, e])), [echoes]);

  const myRooms = useMemo(() => (rooms ?? []).flatMap((room) => {
    const myEchoId = [...room.voices, ...room.helpers].find((id) => myIds?.has(id));
    return myEchoId ? [{ room, myEchoId, title: titleOf(room, byId) }] : [];
  }), [rooms, myIds, byId]);

  const waiting = useMemo(() => {
    const placed = new Set((rooms ?? []).flatMap((room) => [...room.voices, ...room.helpers]));
    return (echoes ?? []).filter((e) => !placed.has(e.id));
  }, [echoes, rooms]);
  const mineWaiting = useMemo(() => waiting.filter((e) => myIds?.has(e.id)), [waiting, myIds]);

  // The heart of Echo: whenever anything changes, see if my waiting lines found their people.
  useEffect(() => {
    if (!echoes || !rooms || !myIds) return;
    mineWaiting.forEach((mine) => {
      const plan = planFor(mine, echoes, rooms, myIds);
      const key = `${mine.id}:${JSON.stringify(plan)}`;
      if (!plan || tried.current.has(key)) return;
      tried.current.add(key); // once per situation, so a refused plan is not repeated forever
      carryOut(plan, mine.id).catch((err) => console.warn('[Echo] room not opened:', err.message));
    });
  }, [echoes, rooms, myIds, mineWaiting]);

  // Reading meaning while typing: a little late is fine, a frozen keyboard is not.
  const text = useDeferredValue(draft.trim());
  const meaning = useMemo(() => (text ? understand(text) : null), [text]);

  const dots = useMemo(() => {
    const oldest = Date.now() - MAP_DAYS * DAY;
    return (echoes ?? []).filter((e) => e.createdAt > oldest).map((echo, i, all) => ({
      echo,
      index: all.length - 1 - i, // newest comes first
      isMine: Boolean(myIds?.has(echo.id)),
      score: meaning ? similarity(meaning, meaningOf(echo.text)) : null,
    }));
  }, [echoes, myIds, meaning]);

  /** Everything the detail card shows about one line on the map. */
  const inspect = (echoId: string) => {
    const echo = byId.get(echoId);
    if (!echo) return null;
    const room = rooms?.find((r) => r.voices.includes(echoId) || r.helpers.includes(echoId)) ?? null;
    const theirs = meaningOf(echo.text);
    return {
      echo,
      topic: theirs.topic,
      room: room && { title: titleOf(room, byId), people: room.voices.length + room.helpers.length },
      match: meaning ? { score: similarity(meaning, theirs), reason: explain(meaning, theirs) } : null,
    };
  };

  return {
    loading: !echoes || !rooms || !myIds,
    failed,
    meaning,
    dots,
    matches: dots.filter((d) => !d.isMine && d.score !== null && d.score >= MATCH_SCORE).length,
    myRooms,
    mineWaiting: mineWaiting.map((echo) => {
      const alike = waiting.filter((e) => !myIds?.has(e.id) && similarity(meaningOf(echo.text), meaningOf(e.text)) >= MATCH_SCORE);
      return { echo, voices: Math.min(VOICES_TO_OPEN - 1, 1 + alike.length), isOffer: meaningOf(echo.text).intent === 'offer' };
    }),
    inspect,
    alreadySaid: Boolean(meaning) && (
      mineWaiting.some((e) => similarity(meaning!, meaningOf(e.text)) >= MATCH_SCORE)
      || myRooms.some(({ room }) => roomScore(meaning!, room, byId) >= MATCH_SCORE)),
  };
};

const titleOf = (room: Room, byId: Map<string, Echo>) =>
  nameGroup(room.voices.flatMap((id) => (byId.has(id) ? [meaningOf(byId.get(id)!.text)] : [])));
