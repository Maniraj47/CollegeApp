import { useEffect, useMemo, useState } from 'react';
import { PULSE_SPAN, pulseOf } from '../nlp/pulse';
import { Echo } from '../nlp/rooms';
import { MAX_PULSE_LINES, watchEchoesSince } from '../services/echo';

/** Campus Pulse, counted again each time somebody says something in Echo. */
export const usePulse = () => {
  const [echoes, setEchoes] = useState<Echo[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => watchEchoesSince(Date.now() - PULSE_SPAN, setEchoes, (err) => {
    console.warn('[Pulse] could not load:', err.message);
    setFailed(true);
  }), []);

  const pulse = useMemo(() => (echoes ? pulseOf(echoes, Date.now()) : null), [echoes]);
  // Older lines were left out, so the week before looks smaller than it was
  return { pulse, failed, isCut: echoes?.length === MAX_PULSE_LINES };
};
