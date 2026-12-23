import { useEffect, useState } from 'react';
import { explain, nameGroup, similarity } from '../nlp/echo';
import { Echo, meaningOf, nickname, Room } from '../nlp/rooms';
import { enterRoom, readEcho, RoomMessage, watchMessages, watchNames, watchRoom } from '../services/echo';

/** One room: who is in it, why they match, and the live messages. */
export const useEchoRoom = (roomId: string, myEchoId: string, uid: string | undefined) => {
  const [room, setRoom] = useState<Room | null>(null);
  const [lines, setLines] = useState<Map<string, Echo>>(new Map());
  const [messages, setMessages] = useState<RoomMessage[] | null>(null);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!uid) return undefined;
    let stops: (() => void)[] = [];
    let closed = false;
    const onError = (err: Error) => {
      if (closed) return;
      console.warn('[Echo] room not loaded:', err.message);
      setFailed(true);
    };
    stops.push(watchRoom(roomId, setRoom, onError));
    // The rules only show messages to people who have entered.
    enterRoom(roomId, uid, myEchoId).then(() => {
      if (!closed) stops.push(watchMessages(roomId, setMessages, onError), watchNames(roomId, setNames, onError));
    }).catch(onError);
    return () => {
      closed = true;
      stops.forEach((stop) => stop());
      stops = [];
    };
  }, [roomId, myEchoId, uid]);

  const memberIds = room ? [...room.voices, ...room.helpers].join(',') : '';
  useEffect(() => {
    let closed = false;
    if (memberIds) {
      Promise.all(memberIds.split(',').map(readEcho)).then((echoes) => {
        if (!closed) setLines(new Map(echoes.flatMap((e) => (e ? [[e.id, e] as const] : []))));
      }).catch((err) => console.warn('[Echo] lines not loaded:', err.message));
    }
    return () => { closed = true; };
  }, [memberIds]);

  const nameOf = (echoId: string) => (echoId === myEchoId ? 'You' : names.get(echoId) ?? nickname(echoId));
  const mine = lines.get(myEchoId);

  const people = [...lines.values()].map((echo) => ({
    id: echo.id,
    name: nameOf(echo.id),
    text: echo.text,
    isHelper: Boolean(room?.helpers.includes(echo.id)),
    match: mine && echo.id !== myEchoId ? {
      score: similarity(meaningOf(mine.text), meaningOf(echo.text)),
      reason: explain(meaningOf(mine.text), meaningOf(echo.text)),
    } : null,
  }));

  return {
    room,
    title: nameGroup((room?.voices ?? []).flatMap((id) => (lines.has(id) ? [meaningOf(lines.get(id)!.text)] : []))),
    people,
    messages: messages?.map((m) => ({ ...m, name: nameOf(m.echoId), isMine: m.echoId === myEchoId })) ?? null,
    nameShown: names.has(myEchoId),
    failed,
  };
};
