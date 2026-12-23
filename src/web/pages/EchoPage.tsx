import React, { useState } from 'react';
import { MATCH_SCORE } from '../../nlp/echo';
import { EXAMPLE_LINES, MATCH_RING, needsUrgentCare, placeOnMap, VOICES_TO_OPEN } from '../../nlp/rooms';
import { useEcho } from '../../hooks/useEcho';
import { deleteEcho, MAX_ECHO_LENGTH, sendEcho } from '../../services/echo';
import { EchoRoom } from '../components/EchoRoom';
import '../styles/echo.css';

const INTENT_LABEL = { need: 'Need', offer: 'Offer', problem: 'Problem' };

type Props = { user: { uid: string }; userData: { displayName?: string } | null };

const EchoPage: React.FC<Props> = ({ user, userData }) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openRoom, setOpenRoom] = useState<{ roomId: string; myEchoId: string } | null>(null);
  const inDanger = needsUrgentCare(draft);
  const echo = useEcho(user.uid, inDanger ? '' : draft); // never compare such a line with others
  const selected = selectedId ? echo.inspect(selectedId) : null;
  const canSend = draft.trim().length >= 3 && !sending && !echo.loading && !inDanger;

  if (openRoom) {
    return <EchoRoom {...openRoom} uid={user.uid} displayName={userData?.displayName} onClose={() => setOpenRoom(null)} />;
  }

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSend) return;
    if (echo.alreadySaid) {
      setError('You already said this. Your earlier line is still looking for its people, or already has a room.');
      return;
    }
    setSending(true);
    setError('');
    try {
      await sendEcho(user.uid, draft.trim());
      setDraft('');
      setSelectedId(null);
    } catch (err) {
      console.warn('[Echo] not sent:', err);
      setError('Not sent. Please check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  const takeBack = (echoId: string) => deleteEcho(echoId)
    .catch(() => setError('Your line was not removed. Please try again.'));

  let status = '';
  if (echo.failed) status = 'Could not load Echo. Check your connection.';
  else if (echo.loading) status = 'Listening...';
  else if (echo.meaning) status = echo.matches ? `${echo.matches} ${echo.matches === 1 ? 'line means' : 'lines mean'} the same` : 'Nobody has said this yet. Be the first.';
  else status = echo.dots.length ? 'Pick a dot to read it. Type to see who means the same.' : 'No lines yet. Say the first one.';

  return (
    <div className="echo">
      <section className="echo-side">
        <h3 className="echo-title">Say what is on your mind</h3>
        <p className="echo-lead">When {VOICES_TO_OPEN} people mean the same, a room opens by itself.</p>
        <form onSubmit={send}>
          <textarea
            className="echo-input"
            aria-label="What is on your mind?"
            placeholder="What is on your mind?"
            value={draft}
            maxLength={MAX_ECHO_LENGTH}
            onChange={(e) => { setDraft(e.target.value); setError(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e); }}
          />
          {inDanger ? (
            <div className="echo-care">
              <strong>Please talk to someone now</strong>
              <p>You matter. Tele-MANAS is free, private and open all day and night.</p>
              <a href="tel:14416">Call 14416</a>
            </div>
          ) : (
            <button type="submit" className="echo-send" disabled={!canSend}>{sending ? 'Sending' : 'Send'}</button>
          )}
        </form>
        {error && <p className="echo-error" role="alert">{error}</p>}
        <p className="echo-note">Students can read your line. They cannot see that you wrote it.</p>

        {!draft && !echo.loading && !echo.failed && !echo.dots.length && (
          <div className="echo-examples">
            <p>Not sure what to say? Try one. Nothing is sent until you press Send.</p>
            {EXAMPLE_LINES.map((line) => (
              <button type="button" key={line} onClick={() => { setDraft(line); setError(''); }}>{line}</button>
            ))}
          </div>
        )}

        {echo.meaning && (
          <div className="echo-chips">
            <span className="echo-chip strong">{INTENT_LABEL[echo.meaning.intent]}</span>
            <span className="echo-chip strong">{echo.meaning.topic ?? 'Topic not clear yet'}</span>
            {echo.meaning.place && <span className="echo-chip">📍 {echo.meaning.place}</span>}
            {echo.meaning.time && <span className="echo-chip">🕒 {echo.meaning.time}</span>}
          </div>
        )}

        {echo.myRooms.map(({ room, myEchoId, title }) => (
          <button type="button" key={room.id} className="echo-room-card" onClick={() => setOpenRoom({ roomId: room.id, myEchoId })}>
            <span>
              <strong>{title}</strong>
              <small>{room.voices.length} voices{room.helpers.length ? `, ${room.helpers.length} can help` : ''}</small>
            </span>
            <span>Enter room</span>
          </button>
        ))}

        {echo.mineWaiting.length > 0 && <h4 className="echo-heading">Your lines, still waiting</h4>}
        {echo.mineWaiting.map(({ echo: line, voices, isOffer }) => (
          <div key={line.id} className="echo-card echo-row">
            <div>
              <p>{line.text}</p>
              <small>{isOffer ? 'Waiting for people who need this' : `${voices} of ${VOICES_TO_OPEN} voices`}</small>
            </div>
            <button type="button" className="echo-link" onClick={() => takeBack(line.id)}>Take back</button>
          </div>
        ))}
      </section>

      <section className="echo-main">
        <p className="echo-status">{status}</p>
        <div className={`echo-map ${echo.meaning ? 'typing' : ''}`}>
          <div className="echo-ring" style={{ width: `${MATCH_RING * 100}%`, height: `${MATCH_RING * 100}%` }}><span>same meaning</span></div>
          <div className="echo-you">You</div>
          {echo.dots.map(({ echo: line, index, isMine, score }) => {
            const { x, y } = placeOnMap(index, score);
            const isMatch = score !== null && score >= MATCH_SCORE;
            return (
              <button
                type="button"
                key={line.id}
                className={`echo-dot ${isMine ? 'mine' : ''} ${isMatch ? 'match' : ''} ${selectedId === line.id ? 'selected' : ''}`}
                style={{ left: `${50 + x * 50}%`, top: `${50 + y * 50}%` }}
                title={line.text}
                aria-label={`Line: ${line.text}`}
                onClick={() => setSelectedId(line.id)}
              />
            );
          })}
        </div>
        {selected && (
          <div className="echo-card">
            <p>“{selected.echo.text}”</p>
            <small>
              {selected.topic ?? 'Topic not clear'}
              {selected.room ? `, in a room of ${selected.room.people}` : ', still waiting'}
            </small>
            {selected.match && (
              <p className="echo-reason">
                Match {Math.round(selected.match.score * 100)}%
                {selected.match.reason.topic
                  ? `. Your words: ${selected.match.reason.mine.join(', ') || 'none'}. Their words: ${selected.match.reason.theirs.join(', ') || 'none'}.`
                  : '. No shared topic.'}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
};

export default EchoPage;
