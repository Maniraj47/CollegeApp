import React, { useEffect, useRef, useState } from 'react';
import { useEchoRoom } from '../../hooks/useEchoRoom';
import { leaveRoom, MAX_MESSAGE_LENGTH, sendRoomMessage, showMyName } from '../../services/echo';

type Props = { roomId: string; myEchoId: string; uid: string; displayName?: string; onClose: () => void };

export const EchoRoom: React.FC<Props> = ({ roomId, myEchoId, uid, displayName, onClose }) => {
  const { room, title, people, messages, nameShown, failed } = useEchoRoom(roomId, myEchoId, uid);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const messageCount = messages?.length ?? 0;

  useEffect(() => {
    if (messageCount) end.current?.scrollIntoView({ block: 'nearest' });
  }, [messageCount]);

  const attempt = async (work: () => Promise<void>, problem: string) => {
    setError('');
    try {
      await work();
      return true;
    } catch (err) {
      console.warn('[Echo]', err);
      setError(problem);
      return false;
    }
  };

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const message = text.trim();
    if (!message) return;
    setText('');
    if (!await attempt(() => sendRoomMessage(roomId, myEchoId, message), 'Message not sent. Please try again.')) setText(message);
  };

  const showName = () => {
    if (displayName && window.confirm(`People in this room will see "${displayName}". You cannot hide it again.`)) {
      attempt(() => showMyName(roomId, myEchoId, displayName), 'Name not shown. Please try again.');
    }
  };

  const leave = async () => {
    if (!room || !window.confirm('Leave this room? Your line is removed too.')) return;
    if (await attempt(() => leaveRoom(room, uid, myEchoId), 'Could not leave. Please try again.')) onClose();
  };

  return (
    <div className="echo-room">
      <header className="echo-room-head">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>← Echo</button>
        <div>
          <h3>{title}</h3>
          <small>{people.length} people who mean the same</small>
        </div>
        <button type="button" className="echo-leave" onClick={leave}>Not for me</button>
      </header>
      <div className="echo-room-body">
        <aside>
          <h4>Why you are together</h4>
          {people.map((person) => (
            <div key={person.id} className={`echo-person ${person.isHelper ? 'helper' : ''}`}>
              <strong>{person.name}{person.isHelper ? ' can help' : ''}</strong>
              <p>“{person.text}”</p>
              {person.match && (
                <small>Match {Math.round(person.match.score * 100)}%: {person.match.reason.mine.join(', ') || 'your line'} ↔ {person.match.reason.theirs.join(', ') || 'their line'}</small>
              )}
            </div>
          ))}
          {!nameShown && displayName && <button type="button" className="echo-show-name" onClick={showName}>Your name is hidden. Show it?</button>}
        </aside>
        <section>
          <div className="echo-messages">
            {failed && <p className="echo-empty">Could not load this room. Check your connection.</p>}
            {messages?.length === 0 && <p className="echo-empty">You all have the same thing on your mind. Say hello.</p>}
            {messages?.map((m) => (
              <div key={m.id} className={`echo-bubble ${m.isMine ? 'mine' : ''}`}>
                {!m.isMine && <strong>{m.name}</strong>}
                {m.text}
              </div>
            ))}
            <div ref={end} />
          </div>
          {error && <p className="echo-error" role="alert">{error}</p>}
          <form className="echo-compose" onSubmit={send}>
            <input aria-label="Write to the room" placeholder="Write to the room" value={text} maxLength={MAX_MESSAGE_LENGTH} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Send</button>
          </form>
        </section>
      </div>
    </div>
  );
};
