import { tokenize } from './words';

export type Intent = 'need' | 'offer' | 'problem';

// Labelled sentences the classifier learns from.
const TRAINING: Record<Intent, string[]> = {
  need: [
    'need help with python', 'I need a tutor for maths', 'looking for a roommate', 'looking for someone to practice guitar with',
    'can someone teach me java', 'can anyone help me with my assignment', 'does anyone have notes for chemistry', 'who has the question paper',
    'want to learn dance', 'want to find a gym buddy', 'searching for a project partner', 'seeking an internship', 'please help me',
    'please send the notes', 'anyone going to the station tomorrow', 'anyone selling a cycle', 'anybody up for football',
    'where do I find the lab', 'how do I apply for a scholarship', 'how can I improve my resume', 'could someone lend me a book',
    'I would like to join a band', 'need a ride home', 'trying to find a study group', 'is there anyone who knows sql', 'require blood donor urgently',
    'help me understand circuits', 'interested in joining the chess club', 'who wants to play cricket', 'can I borrow a laptop',
    'notes needed', 'python tips needed', 'library today anyone', 'cricket at 5 anyone', 'any tips for the test',
  ],
  offer: [
    'I can help with python', 'I can teach maths', 'happy to help juniors', 'I am good at java', 'I am free to teach guitar',
    'I have extra notes you can take', 'I have a spare charger', 'giving away my old books', 'offering free tutoring', 'I will explain dbms to anyone',
    'let me know if you need help', 'ask me about placements', 'I can guide you', 'I know sql well', 'willing to share my notes',
    'I can lend my calculator', 'message me if you want help', 'I got an internship and can share tips', 'glad to mentor first years',
    'I have two seats free in my cab', 'selling my cycle cheap', 'I teach dance every weekend', 'I can drop you at the station',
    'available to review resumes', 'my notes are free for anyone', 'I scored well in physics and can help', 'can donate blood',
    'come to me for coding doubts', 'I am an expert in photography', 'I found a wallet near the gate',
  ],
  problem: [
    'I do not understand python', 'maths is too hard', 'I failed the test again', 'the wifi is not working', 'food is bad', 'I am stuck on this assignment',
    'I am confused about java', 'the bus never comes on time', 'I feel sad', 'feeling anxious', 'feeling low and alone', 'tired and burnt out', 'I am worried about placements', 'I cannot sleep', 'the water is dirty',
    'my roommate is noisy', 'I hate the mess food', 'I lost my wallet', 'the lab computers are broken', 'no one talks to me', 'I am scared of the viva',
    'the library is always crowded', 'I cannot solve these problems', 'I keep forgetting formulas', 'circuits make no sense', 'I am struggling with physics',
    'too much pressure this semester', 'the room is so hot', 'internet is slow again', 'my marks are very low', 'I have no friends', 'recursion is killing me',
    'they cancelled the class again', 'cant follow the lecture', 'cant sleep at night', 'did not get my refund', 'I am weak in maths',
    'found a worm in my food', 'I sit alone in class', 'exams will finish me',
  ],
};

const INTENTS = Object.keys(TRAINING) as Intent[];

// Single words plus neighbouring pairs: "can i" and "i can" mean opposite things.
const features = (text: string) => {
  const words = ['<start>', ...tokenize(text)];
  return words.concat(words.slice(1).map((word, i) => `${words[i]}_${word}`));
};

// Multinomial Naive Bayes: count how often each feature appears under each intent.
const counts = new Map<string, Record<Intent, number>>();
const totals: Record<Intent, number> = { need: 0, offer: 0, problem: 0 };
for (const intent of INTENTS) {
  for (const feature of TRAINING[intent].flatMap(features)) {
    const row = counts.get(feature) ?? { need: 0, offer: 0, problem: 0 };
    row[intent] += 1;
    counts.set(feature, row);
    totals[intent] += 1;
  }
}

const SMOOTHING = 0.3;
const OFFER_MARGIN = Math.log(5);

export const classifyIntent = (text: string): Intent => {
  const known = features(text).filter((f) => counts.has(f));
  const scores = INTENTS.map((intent) => known.reduce((sum, f) =>
    sum + Math.log((counts.get(f)![intent] + SMOOTHING) / (totals[intent] + SMOOTHING * counts.size)), 0));
  // An offer does not count as a voice, so a line is only read as one when that is clear.
  scores[INTENTS.indexOf('offer')] -= OFFER_MARGIN;
  return INTENTS[scores.indexOf(Math.max(...scores))];
};
