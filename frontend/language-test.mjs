import { predict, clean } from "./src/language.ts";
import assert from "node:assert/strict";
const cases = {
  balanced: [
    "What do you recommend for this chart?",
    "kuch sujhav do",
    "मुझे सुझाव दें",
  ],
  family: [
    "Is there any way to keep families together?",
    "family ko saath bithao",
    "परिवार को एक साथ बैठाओ",
  ],
  stable: [
    "How do we move fewer guests?",
    "make fewer moves",
    "badlav kam karo",
    "बदलाव कम करो",
  ],
  comfort: [
    "Please give priority to winter comfort",
    "thand kam karni hai",
    "ठंड कम कीजिए",
  ],
  score: ["Why is our seating satisfaction below 90%?"],
  lookup: ["Where is Aarav Mehta sitting?"],
  seats: ["कितनी सीटें बची हैं"],
  fail: ["What if two heaters stop working?"],
  unknown: ["नमस्ते", "I need a cake", "please book flights"],
};
let n = 0;
for (const [intent, phrases] of Object.entries(cases)) {
  for (const q of phrases) {
    assert.equal(predict(q) ?? "unknown", intent, q);
    n++;
  }
}
assert.equal(clean("#६ को टेबल २ पर बैठाओ!"), "#6 को टेबल 2 पर बैठाओ");
console.log("PASS", n, "multilingual intent cases and Devanagari numerals");
import { recommendation } from "./src/language.ts";
for (const [question, limit, intent] of [
  ["Improve warmth with at most 3 moves", 3, "comfort"],
  ["ठंड कम करो सिर्फ २ बदलाव", 2, "comfort"],
  ["family ko saath rakho sirf 1 move", 1, "family"],
  ["Keep families together with up to 0 moves", 0, "family"],
])
  assert.deepEqual(recommendation(question), { maxMoves: limit, intent });
console.log("PASS 4 movement limit cases");
assert.equal(
  recommendation("Improve warmth but move at most three guests").maxMoves,
  3,
);
assert.equal(recommendation("ठंड कम करो अधिकतम तीन बदलाव").maxMoves, 3);
assert.equal(recommendation("family ko saath rakho sirf do moves").maxMoves, 2);
assert.equal(
  recommendation("Improve warmth without moving anyone").maxMoves,
  0,
);
console.log("PASS number words and zero-move preference");
