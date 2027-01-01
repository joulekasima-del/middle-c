// Everything Sorrel can say. She has a recording for each line, so after changing one run: make-voice.py
import { Pitch, INTERVALS } from "./theory.js";
/** One entry per page of each lesson, in the same order as lessons.js. */
export const SCRIPT = {
  keyboard: [
    "Hello! I'm Sorrel, and I'm so glad you're here! Look at the black keys first. Two, then three, then two again. Learn those groups and you'll never be lost!",
    "C sits just left of any two black keys. The one in the middle is middle C. Go on, play it!",
    "The same note lives in lots of places, one octave apart. Play me three Cs, from left to right!"],
  touch: [
    "Turn the phone sideways whenever you want more keys. Now walk up the white keys, from C to C!",
    "Put the phone flat on a table. One finger for each key, starting with your thumb. Up to G, and back down!",
    "Two keys can go down together! Play C with G. Then C with E!",
    "A phone can teach you notes, rhythm and reading. Touch has to wait for a real piano. And we'll get there, you and me!"],
  alphabet: [
    "Only seven letters! After G, we start all over again. Play from C up to the next C!",
    "Here's a trick, so you never have to count. Learn a few landmarks! Find D, then F, then B. Anywhere you like!",
    "Ooh, one quick question before we go on!"],
  hands: [
    "Your thumb is finger one. Your little finger is five. Curve your hand, as if it held a small ball. And keep that wrist loose!",
    "Right thumb on middle C. Every finger gets its own key. Go up to G, and back down!",
    "Left hand's turn! This time the little finger sits on C. Go up to G, and back down!"],
  "first-tune": [
    "Three notes, and you have a tune! Finger three on E. Then D, then C. Play it twice!",
    "Now the whole song! The middle part has four Cs, then four Ds. Then the beginning comes back. Off you go!"],
  treble: [
    "Music sits on five lines. Higher on the page means further right on the keys. See how the clef curls around G? Play that G!",
    "These notes sit on the lines. Every good boy deserves fudge! Read each one, then play it.",
    "The spaces spell a word: face! Play them from the bottom.",
    "Middle C gets its own little line, just below the rest. Now read this whole line, and play it!"],
  bass: [
    "Down we go! The bass clef is for low notes, mostly your left hand. Its two dots sit around the line for F. Play that F!",
    "Look at the spaces. All cows eat grass! Play them from the bottom.",
    "Ooh, here both hands share one page! Middle C floats between them. Climb from the left hand into the right!"],
  rhythm: [
    "Time to tap your foot! Whole note, four beats. Half note, two. Quarter note, one. And a dot adds half again!",
    "Let's see if those dots make sense!",
    "The top number tells you how many beats are in a bar. Three four sways like a waltz!",
    "The best way to learn rhythm is to play with a click. After this, open a song and choose In time. Start slowly. Slow is how everyone gets fast!"],
  accidentals: [
    "Sharp means the very next key to the right. Flat means the next one to the left. Play F, then F♯!",
    "One black key can have two names! G♯ and A♭ are the very same key. Play all four notes!",
    "A natural takes the sharp or flat away. Now look closely at the keys!"],
  steps: [
    "A half step goes to the nearest key, black or white. Play E to F. Then C to C♯!",
    "Two half steps make a whole step. You skip one key! Play C to D, then E to F♯.",
    "Count every key, the black ones too!"],
  major: [
    "Every major scale follows one recipe! From C, it uses only white keys. Climb it for me!",
    "Eight notes, but only five fingers! After finger three, slip your thumb under. Go up, then all the way back!",
    "The same recipe, starting on G. This time F has to become F♯. Listen for it!"],
  keys: [
    "One sharp at the front changes every F on the line. So when you read F, play F♯!",
    "F major needs one flat: B♭. Check the front of the line before you start!",
    "Each step around the circle adds one sharp. Count up from C!"],
  minor: [
    "The same white keys, but home has moved! Hear how the light changes. Play it slowly.",
    "Every major key has a minor relative. It lives three half steps below!",
    "Lift the seventh note, and the scale leans towards home. Listen for the wide gap before G♯!"],
  intervals: [
    "An interval is the distance between two notes. Count both ends! Play C with E, then C with G.",
    "Move one note down by one key, and bright turns dark. Like magic! Play the major third, then the minor third.",
    "Tie each distance to a tune you know. Your ears will do the rest!"],
  triads: [
    "Three notes make a chord! Play one, skip one, play one, skip one, play one. C, E and G, all together!",
    "Only the middle note moves. C major, then C minor. Hear that?",
    "Four half steps and then three make a major chord. Turn it around for minor. Play all three chords!"],
  inversions: [
    "The same three notes can stand in a new order, and it's still C major! Play all three shapes.",
    "Good players are lazy in a clever way! Keep your thumb on C and let the others move."],
  sevenths: [
    "Let's add one more note on top! G7 sounds unfinished. Play it, then let it come home to C.",
    "Warm, bluesy and mellow! Play each one, and listen to how it changes."],
  diatonic: [
    "Every note of the scale can carry its own chord! Some turn out major, some minor. Play your way up!",
    "One, four and five. With those three you can play thousands of songs!"],
  progression: [
    "Four chords, and so many songs open up! Your hand hardly has to move. Play them slowly.",
    "Now the left hand! Only the lowest note of each chord. Play them in order."],
  "real-piano": [
    "Real keys push back! Let your arm be heavy and your hand be soft.",
    "Bring me along! Put the phone near the piano and turn on the microphone. I'll be listening!",
    "Fifteen minutes, every day. That beats one long evening! Now go and play something you love!"],
};
const pick = a => a[Math.floor(Math.random() * a.length)];
const CLEAN = ["That was perfect!", "Lovely! Not one slip!", "Yes! Exactly that!", "Beautiful! Every single note!"], DONE = ["There it is! Well done!", "You got there!", "That's it! Nicely found!"], YES = ["Yes, that's right!", "Good, well done!", "That's it, lovely!", "Exactly right!"];
export const PRAISE = { clean: () => pick(CLEAN), done: () => pick(DONE), yes: () => pick(YES) };

export const SAY = {
  nudge: "Take your time! Tap Hear it if you want to listen first.", again: "Try again!", notThat: "Not that one. Try again!", blue: "It's the blue key!", playBlue: "Play the blue key!", glowing: "Look at the glowing keys!",
  octave: "Right letter, wrong octave!", left: "Go left!", right: "Go right!", low: "Too low!", high: "Too high!",
  first: "I'm Sorrel! I'll teach you the piano, one small step at a time!", welcome: "Good to see you! Here's what comes next.", allDone: "You've finished every lesson! Now let me check what stayed.", reading: "Two minutes of Note reading will fix that!",
  ready: "I'll ask eight things from your lessons. Any octave will do. Ready?", listen: "Listen, then play!", here: "Here it is. Play it once!", noSlip: "Not one slip! I'm so proud of you!", goodWork: "That's good work!", noHarm: "No harm done! Everyone starts somewhere.",
  ownSong: "Ooh, your own song! Begin with one hand, and go slowly.", hardBar: "One bar gave you the most trouble. Shall we take it alone?", hello: "I'm Sorrel! Play me something, and I'll tell you what I hear!",
  micOff: "Microphone access is off. Allow it for this app in your phone's settings.", micFailed: "The microphone couldn't start. Try again!",
  drillReading: "Read the note, then play it! The ones you miss will come back.", drillEar: "Close your eyes if you like! How far apart are the two notes?", drillChords: "I name a chord, you build it! Hold every note down.", drillScales: "Up and back down! Slow and even beats fast.",
  wider: "It's wider. Listen again!", narrower: "It's narrower. Listen again!", cleanRun: "Clean run! Pick another root, or turn off the key hints.", onceMore: "Done! Try once more without a slip.",
  waitClean: "No wrong notes! Now try it In time!", waitSome: "You made it to the end! Once the wrong notes are nearly gone, try it In time.", slower: "Try a slower tempo, or loop the hardest two bars.", rush: "You tend to rush. Listen for the click!", late: "You tend to land late. Look one note ahead!", solid: "Solid! Raise the tempo, or add the other hand!", close: "So close! One more pass!",
};
export const STARS = ["Not yet, but you're on your way!", "One star!", "Two stars!", "Three stars! Wonderful!"];
// Lines with a note, a number or a lesson in them.
export const wasNote = n => `That was ${n}.`, goLeft = n => `Go left to ${n}!`, goRight = n => `Go right to ${n}!`, lookFor = n => `Look for ${n}!`, notIn = n => `There's no ${n} in it!`, yesNote = n => `Yes, that's ${n === "F" ? "an F" : n === "G" ? "a G" : n}!`, catching = n => `The note ${n} keeps catching you out!`;
export const yesInterval = i => `Yes, that's ${/^O|^U/.test(INTERVALS[i]) ? "an" : "a"} ${INTERVALS[i].toLowerCase()}${INTERVALS[i].endsWith("6th") ? " apart" : ""}!`, notInterval = i => `Not ${/^O|^U/.test(INTERVALS[i]) ? "an" : "a"} ${INTERVALS[i].toLowerCase()}${INTERVALS[i].endsWith("6th") ? " apart" : ""}.`;
export const score = n => `${n} of 8, right first time!`, lastScore = n => `Last time you got ${n} of 8.`, lookAgain = t => `Have another look at “${t}”.`;
export const NAMES = ["C", "D", "E", "F", "G", "A", "B"].flatMap(l => [l, l + "♯", l + "♭"]);

/** The full list, for recording. `bank` and `lessons` are passed in to keep this file free of them. */
export function everyLine({ lessons, songs, questions, bankIds }) {
  const nums = [0, 1, 2, 3, 4, 5, 6, 7, 8], ints = INTERVALS.map((_, i) => i).slice(1), white = NAMES.filter(n => n.length === 1);
  return [...new Set([...Object.values(SCRIPT).flat(), ...lessons.flatMap(l => l.pages).filter(p => p.task?.kind === "quiz").flatMap(p => [p.task.q, p.task.why]), ...songs.map(s => s.tip).filter(Boolean),
    ...CLEAN, ...DONE, ...YES, ...Object.values(SAY), ...STARS, ...[wasNote, goLeft, goRight, lookFor, notIn].flatMap(f => NAMES.map(f)), ...[yesNote, catching].flatMap(f => white.map(f)),
    ...[yesInterval, notInterval].flatMap(f => ints.map(f)), ...[score, lastScore].flatMap(f => nums.map(f)), ...bankIds.map(id => lookAgain(lessons.find(l => l.id === id).title)), ...questions])];
}
/** How to say what is written with signs. */
const SIGNS = {
  "What are I, IV and V in G major?": "What are chords one, four and five, in G major?",
  "2 beats + 1 beat = 3 beats.": "Two beats plus one beat is three beats!", "E–F and B–C are the two places where white keys are direct neighbours.": "From E to F, and from B to C. Those are the two places where white keys are direct neighbours!",
  "D-E-F-G-A is five letters.": "D, E, F, G, A. That's five letters!",
};
export const aloud = s => SIGNS[s] ?? s;
