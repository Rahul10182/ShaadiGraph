// Supervised nearest-neighbour intent matching. Word features distinguish
// short commands, character trigrams tolerate spelling and inflection changes.
const examples = {
  score:
    "why is satisfaction low|explain score|seating satisfaction breakdown|score kam kyun hai|स्कोर कम क्यों है|संतुष्टि कितनी है",
  lookup:
    "where is guest sitting|why is guest here|find guest|where am i seated|kahan baithe hain|kyun yahan|कहाँ बैठे हैं|क्यों बैठाया|किस टेबल पर हैं",
  seats:
    "how many wheelchair spaces are available|accessible seats|khali jagah|how many seats are free|how much space is left|open seats|how many guests are coming|kitni seats khali hain|kitne log aa rahe hain|कितनी सीटें खाली हैं|कितने मेहमान हैं",
  move: "move guest to table|seat at table|shift to table|put on table|ko table par bithao|table pe bhejo|टेबल पर बैठाओ|टेबल पर ले जाओ|टेबल पर बैठाएं",
  warm: "seat near the heater|give a warm seat|move grandparents closer to heaters|needs warmth|heater ke paas bithao|garam jagah chahiye|हीटर के पास बैठाओ|गर्म सीट चाहिए",
  fail: "heaters break|heater failure|heaters stop working|heater breaks|heater failed|heater off|heater stops working|heater band ho gaya|heater kharab hai|हीटर बंद है|हीटर खराब हो गया",
  heat: "add heater|turn on heater|heater chalu karo|heater lagao|हीटर लगाओ|हीटर चालू करो",
  confirm:
    "confirm all pending guests|confirm family|coming to the wedding|rsvp yes|family aa rahi hai|aur log aa rahe hain|sabko confirm karo|परिवार आ रहा है|सभी को कन्फर्म करो|आ रहे हैं",
  family:
    "keep families together|avoid family splits|family first|seat relatives together|family ko saath rakho|परिवार को साथ रखो|परिवार एक साथ",
  comfort:
    "improve warmth|prioritize winter comfort|more warm seats|reduce cold exposure|make guests warmer|thand kam karo|गर्म सीटों को प्राथमिकता दो|ठंड कम करो",
  stable:
    "minimize moves|move fewer guests|fewest changes|avoid moving guests|minimum disruption|kam se kam badlav|कम बदलाव|कम लोगों को हटाओ",
  balanced:
    "give me recommendations|best strategy|recommendations|what do you recommend|suggest a better arrangement|recommend a plan|suggest improvements|best seating plan|optimize seating|improve satisfaction|balance everything|kya behtar hoga|sujhav do|सुझाव दो|बेहतर योजना बताओ|सबसे अच्छा प्लान",
};
export type Intent = keyof typeof examples;
export function clean(value: string) {
  return value
    .normalize("NFC")
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 2406))
    .replace(/[^\p{L}\p{M}\d#_-]+/gu, " ")
    .trim();
}
function features(s: string) {
  const v = new Map<string, number>();
  for (const w of clean(s).split(" ")) {
    if (!w || /^#?\d+$/.test(w)) continue;
    v.set("=" + w, 2);
    const word = "^" + w + "$";
    for (let i = 0; i < word.length - 2; i++) v.set(word.slice(i, i + 3), 1);
  }
  const norm = Math.sqrt([...v.values()].reduce((sum, x) => sum + x * x, 0));
  for (const [k, x] of v) v.set(k, x / norm);
  return v;
}
const train = (Object.keys(examples) as Intent[]).flatMap((intent) =>
  examples[intent].split("|").map((s) => ({ intent, v: features(s) })),
);
export function predict(q: string) {
  const input = features(q);
  const nearest = train
    .map(({ intent, v }) => {
      let score = 0;
      for (const [k, x] of v) score += x * (input.get(k) ?? 0);
      return { intent, score };
    })
    .sort((a, b) => b.score - a.score);
  const votes = new Map<Intent, number>();
  for (const { intent, score } of nearest.slice(0, 5))
    votes.set(intent, (votes.get(intent) ?? 0) + score ** 4);
  return nearest[0].score >= 0.36
    ? [...votes].sort((a, b) => b[1] - a[1])[0][0]
    : undefined;
}

// Separate the movement constraint before classifying the organizer's goal.
export function recommendation(text: string) {
  const numerals = [
    "zero शून्य",
    "one ek एक",
    "two do दो",
    "three teen तीन",
    "four char chaar चार",
    "five paanch पांच पाँच",
    "six छह",
    "seven saat सात",
    "eight aath आठ",
    "nine नौ",
    "ten das दस",
  ];
  const q = clean(text)
    .split(" ")
    .map((token) => {
      const n = numerals.findIndex((set) => set.split(" ").includes(token));
      return n < 0 ? token : String(n);
    })
    .join(" ");
  const limit = q.match(
    /(?:at most|no more than|up to|max(?:imum)?|sirf|zyada se zyada|अधिकतम|सिर्फ) (\d+)(?: |$)/,
  );
  const exact = q.match(
    /(?:^| )(\d+) (?:moves? max|moves? or fewer|se zyada nahi|से ज्यादा नहीं)(?: |$)/,
  );
  const maxMoves =
    limit || exact
      ? Number((limit ?? exact)![1])
      : /without moving anyone|without moving guests|no moves/.test(q)
        ? 0
        : undefined;
  const goal = q
    .replace(
      /(?:move |moving )?(?:at most|no more than|up to|max(?:imum)?|sirf|zyada se zyada|अधिकतम|सिर्फ) \d+.*$/,
      "",
    )
    .trim();
  const intent = predict(goal);
  return {
    maxMoves,
    intent: /family|families|parivaar|परिवार/.test(q)
      ? "family"
      : /warmer|warmth|comfort|thand|गर्मी|ठंड/.test(q)
        ? "comfort"
        : intent === "stable"
          ? "stable"
          : "balanced",
  } as const;
}
