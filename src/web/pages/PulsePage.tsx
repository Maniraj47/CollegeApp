import React from 'react';
import { usePulse } from '../../hooks/usePulse';
import { dayText, LINES_TO_SHOW, linesText, PULSE_DAYS, topicDetails, trendText } from '../../nlp/pulse';
import { MAX_PULSE_LINES } from '../../services/echo';
import '../styles/pulse.css';

const PulsePage: React.FC = () => {
  const { pulse, failed, isCut } = usePulse();

  if (failed) return <p role="alert">Could not load Campus Pulse. Check your connection and reload.</p>;
  if (!pulse) return <p>Listening...</p>;

  const { days, thisWeek, lastWeek, topics, growing, hidden } = pulse;
  const busiest = Math.max(...days, 1);
  const [top] = topics;

  return (
    <div className="pulse fade-in">
      <div className="pulse-tiles">
        <section className="pulse-card">
          <h3>Said in the last 7 days</h3>
          <strong>{linesText(thisWeek)}</strong>
          <p>{thisWeek + lastWeek ? trendText(thisWeek, lastWeek) : 'Nothing said yet'}</p>
        </section>
        <section className="pulse-card">
          <h3>Biggest need</h3>
          <strong>{top?.topic ?? 'Not clear yet'}</strong>
          <p>{top ? linesText(top.count) : `Shows after ${LINES_TO_SHOW} lines on one topic`}</p>
        </section>
        <section className="pulse-card">
          <h3>Growing fastest</h3>
          <strong>{growing?.topic ?? 'Nothing is growing'}</strong>
          <p>{growing ? trendText(growing.count, growing.before) : 'Compared with the week before'}</p>
        </section>
      </div>

      <section className="pulse-card">
        <h3>What students need most, last 7 days</h3>
        {topics.length ? (
          <ol className="pulse-topics">
            {topics.map((topic) => (
              <li key={topic.topic}>
                <div className="pulse-row"><strong>{topic.topic}</strong><span>{linesText(topic.count)}</span></div>
                <div className="pulse-bar"><div style={{ width: `${(topic.count / top.count) * 100}%` }} /></div>
                <p>{topicDetails(topic)}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="pulse-empty">No topic has {LINES_TO_SHOW} lines yet. When students speak up in Echo, their needs show here.</p>
        )}
        {hidden > 0 && <p className="pulse-note">{linesText(hidden)} not shown: the topic is too small or not clear.</p>}
      </section>

      <section className="pulse-card">
        <h3>Lines per day</h3>
        <div className="pulse-days">
          {days.map((count, i) => (
            <div
              key={dayText(i)}
              className={i < PULSE_DAYS / 2 ? 'before' : ''}
              role="img"
              aria-label={`${dayText(i)}: ${linesText(count)}`}
              data-tip={`${dayText(i)}: ${linesText(count)}`}
            >
              <span style={{ height: `${(count / busiest) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="pulse-axis"><span>Week before</span><span>Last 7 days</span></div>
      </section>

      <p className="pulse-note">
        Counted from Echo lines by the app itself. No names and no lines are shown here, and a topic shows only after {LINES_TO_SHOW} lines. The app can put a line under the wrong topic.
        {isCut && ` Only the newest ${MAX_PULSE_LINES} lines are counted, so the week before may look too small.`}
      </p>
    </div>
  );
};

export default PulsePage;
