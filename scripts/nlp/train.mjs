// Trains the Echo topic classifier and writes src/nlp/model.json.
//
//   node scripts/nlp/train.mjs <folder with model.safetensors and tokenizer.json>
//
// The folder comes from https://huggingface.co/minishlab/potion-base-8M (MIT license):
// 256 numbers for each word piece. On top of it we train our own classifier (softmax
// regression) on the campus sentences in this folder.
import fs from 'node:fs';
import path from 'node:path';
import topics from './topics.mjs';
import sentences from './topicSentences.mjs';
import { STOP_WORDS, tokenize } from '../../src/nlp/words.ts';

const DIM = 256;
const STOP_WEIGHT = 0.3; // same as src/nlp/echo.ts
const EPOCHS = 100;
const LEARNING_RATE = 0.05;
const L2 = 3e-6;

// ─── Load the word pieces we can meet: plain letters and digits ────────────
const folder = process.argv[2];
const file = fs.readFileSync(path.join(folder, 'model.safetensors'));
const start = 8 + Number(file.readBigUInt64LE(0));
const { vocab } = JSON.parse(fs.readFileSync(path.join(folder, 'tokenizer.json'), 'utf8')).model;
const pieces = Object.entries(vocab).filter(([piece]) => /^(##)?[a-z0-9]+$/.test(piece));
const rowOf = new Map(pieces.map(([piece], row) => [piece, row])); // a Map, so "constructor" is just a word

// Pack every number into 4 bits (-7..7) with one scale per piece: 8x smaller than the original.
const packed = new Uint8Array(pieces.length * DIM / 2);
const scales = new Float32Array(pieces.length);
const vectors = new Float32Array(pieces.length * DIM); // unpacked again, so we train on what we ship
pieces.forEach(([, id], row) => {
  const v = Array.from({ length: DIM }, (_, i) => file.readFloatLE(start + (id * DIM + i) * 4));
  scales[row] = Math.max(...v.map(Math.abs)) / 7 || 0;
  v.forEach((x, i) => {
    const q = Math.round(x / (scales[row] || 1));
    packed[(row * DIM + i) >> 1] |= (q + 8) << (i % 2 ? 4 : 0);
    vectors[row * DIM + i] = q * scales[row];
  });
});

const split = (word) => {
  const rows = [];
  for (let from = 0; from < word.length;) {
    let to = word.length;
    while (to > from && !rowOf.has((from ? '##' : '') + word.slice(from, to))) to -= 1;
    if (to === from) return [];
    rows.push(rowOf.get((from ? '##' : '') + word.slice(from, to)));
    from = to;
  }
  return rows;
};

const embed = (text) => {
  const sum = new Float32Array(DIM);
  tokenize(text).forEach((word) => split(word).forEach((row) => {
    const weight = STOP_WORDS.has(word) ? STOP_WEIGHT : 1;
    for (let i = 0; i < DIM; i += 1) sum[i] += weight * vectors[row * DIM + i];
  }));
  const length = Math.hypot(...sum) || 1;
  return sum.map((x) => x / length);
};

// ─── Train: softmax regression with Adam ───────────────────────────────────
const ids = Object.keys(topics);
const SIZE = DIM + 1; // last number is the bias

const scoresOf = (weights, x) => ids.map((_, k) => {
  let z = weights[k * SIZE + DIM];
  for (let i = 0; i < DIM; i += 1) z += weights[k * SIZE + i] * x[i];
  return z;
});

const train = (examples) => {
  const weights = new Float32Array(ids.length * SIZE);
  const m = new Float32Array(weights.length);
  const v = new Float32Array(weights.length);
  for (let epoch = 1; epoch <= EPOCHS; epoch += 1) {
    const gradient = new Float32Array(weights.length);
    examples.forEach(({ x, topic }) => {
      const z = scoresOf(weights, x);
      const max = Math.max(...z);
      const e = z.map((s) => Math.exp(s - max));
      const total = e.reduce((a, b) => a + b, 0);
      for (let k = 0; k < ids.length; k += 1) {
        const error = e[k] / total - (k === topic ? 1 : 0);
        for (let i = 0; i < DIM; i += 1) gradient[k * SIZE + i] += error * x[i];
        gradient[k * SIZE + DIM] += error;
      }
    });
    for (let j = 0; j < weights.length; j += 1) {
      const g = gradient[j] / examples.length + L2 * weights[j];
      m[j] = 0.9 * m[j] + 0.1 * g;
      v[j] = 0.999 * v[j] + 0.001 * g * g;
      weights[j] -= LEARNING_RATE * (m[j] / (1 - 0.9 ** epoch)) / (Math.sqrt(v[j] / (1 - 0.999 ** epoch)) + 1e-8);
    }
  }
  return weights;
};

const toExamples = (list, topic) => list.map((text) => ({ x: embed(text), topic }));
const fromSentences = ids.flatMap((id, k) => toExamples(sentences[id].split('|'), k));
const fromWords = ids.flatMap((id, k) => toExamples(topics[id][1].split(',').filter((w) => w.trim()), k));

// Honest check: hide a quarter of the sentences, train on the rest, guess the hidden ones. Four rounds.
let right = 0;
for (let fold = 0; fold < 4; fold += 1) {
  const weights = train([...fromSentences.filter((_, i) => i % 4 !== fold), ...fromWords]);
  fromSentences.filter((_, i) => i % 4 === fold).forEach(({ x, topic }) => {
    const z = scoresOf(weights, x);
    if (z.indexOf(Math.max(...z)) === topic) right += 1;
  });
}
console.log(`${ids.length} topics, ${fromSentences.length} sentences`);
console.log(`Hidden sentences put in the right topic: ${(100 * right / fromSentences.length).toFixed(1)}% (guessing: ${(100 / ids.length).toFixed(1)}%)`);

const base64 = (array) => Buffer.from(array.buffer).toString('base64');
fs.writeFileSync('src/nlp/model.json', JSON.stringify({
  source: 'Word pieces: minishlab/potion-base-8M (MIT). Topic weights: scripts/nlp/train.mjs.',
  topics: ids.map((id) => topics[id][0]),
  weights: base64(train([...fromSentences, ...fromWords])),
  pieces: pieces.map(([piece]) => piece).join(' '),
  scales: base64(scales),
  vectors: base64(packed),
}));
console.log(`src/nlp/model.json: ${(fs.statSync('src/nlp/model.json').size / 1e6).toFixed(1)} MB`);
