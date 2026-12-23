import {
  arrayRemove, arrayUnion, collection, doc, getDoc, limit, onSnapshot, orderBy, query, QueryDocumentSnapshot, runTransaction,
  serverTimestamp, setDoc, Timestamp, where, writeBatch,
} from 'firebase/firestore';
import { firestore } from '../config/firebaseConfig';
import { Echo, Plan, Room } from '../nlp/rooms';

export const MAX_ECHO_LENGTH = 200; // same limits as firestore.rules
export const MAX_MESSAGE_LENGTH = 1000;
const RECENT_ECHOES = 150;
const RECENT_ROOMS = 50;
/** Keeps one look at Campus Pulse cheap on the free Firebase plan. */
export const MAX_PULSE_LINES = 500;

export type RoomMessage = { id: string; echoId: string; text: string };
type OnError = (err: Error) => void;

const millis = (value: unknown) => (value instanceof Timestamp ? value.toMillis() : Date.now());
const roomRef = (roomId: string) => doc(firestore, 'echoRooms', roomId);
const toEcho = (d: QueryDocumentSnapshot): Echo => ({ id: d.id, text: d.data().text, createdAt: millis(d.data().createdAt) });
const toRoom = (d: QueryDocumentSnapshot): Room => ({
  id: d.id, voices: d.data().voices, helpers: d.data().helpers, createdAt: millis(d.data().createdAt),
});

// ─── Listening ─────────────────────────────────────────────────────────────
export const watchEchoes = (onData: (echoes: Echo[]) => void, onError: OnError) =>
  onSnapshot(query(collection(firestore, 'echoes'), orderBy('createdAt', 'desc'), limit(RECENT_ECHOES)), (snapshot) => {
    onData(snapshot.docs.map(toEcho));
  }, onError);

/** The newest lines since a moment, for Campus Pulse. */
export const watchEchoesSince = (since: number, onData: (echoes: Echo[]) => void, onError: OnError) =>
  onSnapshot(query(
    collection(firestore, 'echoes'), where('createdAt', '>=', Timestamp.fromMillis(since)), orderBy('createdAt', 'desc'), limit(MAX_PULSE_LINES),
  ), (snapshot) => {
    onData(snapshot.docs.map(toEcho));
  }, onError);

export const watchRooms = (onData: (rooms: Room[]) => void, onError: OnError) =>
  onSnapshot(query(collection(firestore, 'echoRooms'), orderBy('createdAt', 'desc'), limit(RECENT_ROOMS)), (snapshot) => {
    onData(snapshot.docs.map(toRoom));
  }, onError);

export const watchRoom = (roomId: string, onData: (room: Room) => void, onError: OnError) =>
  onSnapshot(roomRef(roomId), (snapshot) => { if (snapshot.exists()) onData(toRoom(snapshot)); }, onError);

export const readEcho = async (echoId: string): Promise<Echo | null> => {
  const d = await getDoc(doc(firestore, 'echoes', echoId));
  const data = d.data();
  return data ? { id: d.id, text: data.text, createdAt: millis(data.createdAt) } : null;
};

/** Which lines are mine. The rules let nobody else ask this. */
export const watchMyEchoIds = (uid: string, onData: (ids: Set<string>) => void, onError: OnError) =>
  onSnapshot(query(collection(firestore, 'echoOwners'), where('uid', '==', uid)), (snapshot) => {
    onData(new Set(snapshot.docs.map((d) => d.id)));
  }, onError);

export const watchMessages = (roomId: string, onData: (messages: RoomMessage[]) => void, onError: OnError) =>
  onSnapshot(query(collection(roomRef(roomId), 'messages'), orderBy('createdAt', 'asc')), (snapshot) => {
    onData(snapshot.docs.map((d) => ({ id: d.id, echoId: d.data().echoId, text: d.data().text })));
  }, onError);

export const watchNames = (roomId: string, onData: (names: Map<string, string>) => void, onError: OnError) =>
  onSnapshot(collection(roomRef(roomId), 'names'), (snapshot) => {
    onData(new Map(snapshot.docs.map((d) => [d.id, d.data().name])));
  }, onError);

// ─── Writing ───────────────────────────────────────────────────────────────
/** Saves the line, and apart from it, in a place only the writer can read, who wrote it. */
export const sendEcho = async (uid: string, text: string) => {
  const echo = doc(collection(firestore, 'echoes'));
  const batch = writeBatch(firestore);
  batch.set(echo, { text, createdAt: serverTimestamp() });
  batch.set(doc(firestore, 'echoOwners', echo.id), { uid });
  await batch.commit();
};

export const deleteEcho = async (echoId: string) => {
  const batch = writeBatch(firestore);
  batch.delete(doc(firestore, 'echoes', echoId));
  batch.delete(doc(firestore, 'echoOwners', echoId));
  await batch.commit();
};

/** Opens a room or joins one, as decided by planFor(). */
export const carryOut = (plan: Plan, myEchoId: string) => runTransaction(firestore, async (tx) => {
  const ref = roomRef(plan.roomId);
  const room = await tx.get(ref);
  if (plan.type === 'open') {
    // Another phone noticed the same group first: its room is as good as ours.
    if (!room.exists()) tx.set(ref, { voices: plan.voices, helpers: plan.helpers, createdAt: serverTimestamp() });
  } else if (room.exists()) {
    tx.update(ref, { [plan.as]: arrayUnion(myEchoId) });
  }
});

/** Lets the rules see that this student belongs to the room. Needed before reading messages. */
export const enterRoom = (roomId: string, uid: string, echoId: string) =>
  setDoc(doc(roomRef(roomId), 'members', uid), { echoId });

/** Leaves the room and removes the line, so it is not matched into the same room again. */
export const leaveRoom = async (room: Room, uid: string, echoId: string) => {
  const batch = writeBatch(firestore);
  batch.update(roomRef(room.id), { [room.voices.includes(echoId) ? 'voices' : 'helpers']: arrayRemove(echoId) });
  batch.delete(doc(roomRef(room.id), 'members', uid));
  batch.delete(doc(firestore, 'echoes', echoId));
  batch.delete(doc(firestore, 'echoOwners', echoId));
  await batch.commit();
};

export const sendRoomMessage = (roomId: string, echoId: string, text: string) =>
  setDoc(doc(collection(roomRef(roomId), 'messages')), { echoId, text, createdAt: serverTimestamp() });

export const showMyName = (roomId: string, echoId: string, name: string) =>
  setDoc(doc(roomRef(roomId), 'names', echoId), { name });
