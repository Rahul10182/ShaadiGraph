/** @jsxImportSource ./locale */
import { Voice } from "./Tools";
import { cloud, request } from "./Cloud";
import type { Wedding } from "./Organizer";
import { useState, useRef, useEffect } from "react";
import { Sparkles, Send } from "lucide-react";
import { predict, clean, recommendation } from "./language";
import { rating, type Comparison } from "./Insights";
import { choices, type Strategy } from "./Winter";
import type { Plan, Proposal } from "./Venue";

type Props = {
  guided?: boolean;
  wedding: Wedding;
  startOpen: boolean;
  plan: Plan;
  base: Plan;
  busy: boolean;
  draft: boolean;
  working: (b: boolean) => void;
  show: (
    plan: Plan,
    summary: string,
    move?: Proposal["move"],
    results?: Comparison[],
    maxMoves?: number,
  ) => void;
};
type Reply = { text: string; context?: string; tool?: Strategy };
async function solve(
  p: Plan,
  strategy: Strategy,
  move?: Proposal["move"],
  maxMoves?: number,
): Promise<Comparison> {
  const res = await fetch(
    (import.meta.env.VITE_API_BASE || "") + "/api/solve",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...p, strategy, move, maxMoves }),
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!res.ok) throw Error();
  const data = await res.json();
  return {
    strategy,
    plan: data.assignments
      ? { ...p, previousAssignments: data.assignments, strategy }
      : undefined,
    message: data.assignments ? data.status : data.issues.join(" "),
  };
}
async function answer(
  raw: string,
  last: string,
  { plan: p, base, show }: Props,
): Promise<Reply> {
  const q = clean(raw),
    hi = /[\u0900-\u097f]/.test(raw),
    say = (en: string, h: string) => (hi ? h : en);
  const reply = (text: string, context?: string) => ({ text, context });
  const has = (s: string) => (" " + q + " ").includes(" " + s + " ");
  const all = (s: string) => s.split("|").some(has);
  const help = say(
    "Try “Where is #6?”, “Move #6 to table 2”, “Confirm Malhotra family”, “Table 1 heater failed” or “Suggest improvements”.",
    "पूछें “#6 कहाँ बैठे हैं?”, “#6 को टेबल 2 पर बैठाओ”, “टेबल 1 का हीटर बंद है” या “सुझाव दो”।",
  );
  if (
    !q ||
    all(
      "not|don't|don t|never|mat|nahi|नहीं|मत|delete|remove|cancel|unlock|reset|हटाओ|हटाना",
    )
  )
    return reply(help);
  const ids: string[] =
    q
      .replace(/(table|टेबल|मेज)\s*#(?=\d)/gu, "$1 ")
      .match(/#[\p{L}\p{M}\d_-]+/gu) ?? [];
  const names = p.guests.filter((g) => clean(g.name) && has(clean(g.name)));
  const people = ids.length
    ? p.guests.filter((g) => ids.includes("#" + clean(g.id)))
    : names;
  const follow =
    all("him|her|them|unko|inko|इन्हें|उन्हें|वहाँ|there") ||
    /^(why|kyun|क्यों)$/.test(q);
  const guest =
    people.length === 1
      ? people[0]
      : !ids.length && !people.length && follow
        ? p.guests.find((g) => g.id === last)
        : undefined;
  const active = p.guests.filter((g) => g.confirmed);
  const loc = (id: string) =>
    p.tables.find((t) => t.id === p.previousAssignments[id]);
  const tableIds = [
    ...q.matchAll(/(?:\btable[s]?|टेबल|मेज|\bt)\s*#?(\d+)/gu),
  ].map((m) => String(+m[1]));
  const label = guest ? guest.name + " (#" + guest.id + ")" : "";
  const need = say(
    "Use one exact guest name or ID, for example #6. I won't guess identities or ages.",
    "एक पूरा नाम या आईडी दें, जैसे #6।",
  );
  const clarify = say(
    "Specify the table number, for example “Table 1 heater failed”.",
    "टेबल नंबर लिखें, जैसे “टेबल 1 का हीटर बंद है”।",
  );
  const { maxMoves, intent: goalIntent } = recommendation(q);
  let intent = predict(q);
  if (all("score|स्कोर|संतुष्टि") || has("why is satisfaction low"))
    intent = "score";
  else if (
    all("where|why|kahan|kyun|कहां|कहाँ|क्यों|किस") &&
    (guest || ids.length || names.length)
  )
    intent = "lookup";
  else if (
    all(
      "failed|failure|breaks|off|band|kharab|बंद|खराब|stop working|stops working",
    ) &&
    /heater|हीटर/.test(q)
  )
    intent = "fail";
  else if (/heater|हीटर/.test(q) && all("paas|पास|near|closer"))
    intent = "warm";
  else if (all("how many|kitne|कितने|कितनी") && !guest) intent = "seats";
  else if (all("confirm|कन्फर्म|आ रहे|aa rahe|aa rahi")) intent = "confirm";
  else if (all("move|shift|seat|bithao|बैठाओ|बैठाएं") && tableIds.length)
    intent = "move";
  if (ids.length > 1 || people.length > 1 || (ids.length && !guest))
    return reply(need);
  if (intent === "seats") {
    if (all("accessible|wheelchair|access|व्हीलचेयर|सुलभ")) {
      const slots = p.tables.reduce((sum, t) => sum + t.slots, 0),
        taken = active.filter((g) => g.access).length;
      return reply(
        say(
          `${slots - taken} of ${slots} accessible positions unallocated. A move may be needed to free a seat.`,
          `${slots} में से ${slots - taken} सुलभ स्थान बचे हैं। सीट बदलनी पड़ सकती है।`,
        ),
      );
    }
    const cap = p.tables.reduce((n, t) => n + t.capacity, 0);
    return reply(
      say(
        `${active.length} seated, ${cap - active.length} open seats, ${p.guests.length - active.length} pending RSVPs. Groups and access requirements can limit availability.`,
        `${active.length} बैठे हैं, ${cap - active.length} सीटें खाली हैं और ${p.guests.length - active.length} जवाब बाकी हैं।`,
      ),
    );
  }
  if (intent === "score") {
    const r = rating(p, base);
    return reply(
      say("Satisfaction", "संतुष्टि") +
        " " +
        (r.score === null ? "—" : r.score + "%") +
        " · " +
        r.parts
          .map(
            ([key, w, v], i) =>
              (hi ? ["गर्मी", "परिवार साथ", "स्थिर सीटें", "हवा से बचाव"][i] : key) +
              " " +
              (v === null ? "—" : Math.round(v) + "%") +
              " (" +
              w +
              "%)",
          )
          .join(" · ") +
        say(
          ". Missing factors are excluded. Try “Suggest improvements”.",
          "। उपलब्ध कारक ही गिने जाते हैं।",
        ),
    );
  }
  if (intent === "lookup") {
    if (!guest) return reply(need);
    const t = loc(guest.id);
    if (!guest.confirmed || !t)
      return reply(
        label + say(" is awaiting RSVP.", " की पुष्टि बाकी है।"),
        guest.id,
      );
    const family = active.filter(
      (g) =>
        guest.family &&
        g.family === guest.family &&
        g.id !== guest.id &&
        loc(g.id) === t,
    ).length;
    return reply(
      [
        label,
        say("Table ", "टेबल ") + t.id,
        t.zone,
        say(family + " family members here", family + " परिवारजन साथ"),
        guest.access && say("Accessible position", "सुलभ सीट"),
        guest.group && say("Together group ", "समूह ") + guest.group,
        guest.warm &&
          say(
            t.zone === "Warm" ? "Warmth met" : "Warmth unmet",
            t.zone === "Warm" ? "गर्म सीट मिली" : "गर्म सीट नहीं मिली",
          ),
      ]
        .filter(Boolean)
        .join(" · "),
      guest.id,
    );
  }
  if (
    maxMoves !== undefined &&
    !guest &&
    !tableIds.length &&
    !["confirm", "lookup", "seats"].includes(intent ?? "")
  ) {
    if (maxMoves > 400) return reply("Choose a move limit from 0 to 400.");
    intent = goalIntent;
  }
  if (intent && Object.hasOwn(choices, intent)) {
    if (
      maxMoves === undefined &&
      /(at most|no more than|up to|max(?:imum)? |sirf |अधिकतम|सिर्फ)/.test(q)
    )
      return reply(
        say(
          "Please choose a move limit above or use digits, like “at most 3 moves”.",
          "ऊपर सीमा चुनें या अंक लिखें, जैसे अधिकतम 3 बदलाव।",
        ),
      );
    const goal = intent as Strategy;
    const options: Comparison[] = [];
    for (const s of Object.keys(choices) as Strategy[]) {
      const candidate = await solve(p, s, undefined, maxMoves);
      if (
        candidate.plan &&
        maxMoves !== undefined &&
        rating(candidate.plan, p).moves > maxMoves
      )
        continue;
      options.push(candidate);
    }
    const value = (plan: Plan) => {
      const r = rating(plan, p);
      return goal === "family"
        ? -r.winter.splits
        : goal === "comfort"
          ? -r.winter.missed
          : goal === "stable"
            ? -r.moves
            : (r.score ?? 0);
    };
    const ranked = options
      .flatMap((o) => (o.plan ? [o.plan] : []))
      .sort(
        (a, b) =>
          value(b) - value(a) ||
          (rating(b, p).score ?? 0) - (rating(a, p).score ?? 0) ||
          rating(a, p).moves - rating(b, p).moves ||
          Number(b.strategy === goal) - Number(a.strategy === goal),
      );
    const best = ranked[0];
    if (!best)
      return reply(options[0]?.message ?? "No plan within the move limit.");
    const r = rating(best, p),
      prev = rating(p, p);
    const placement = p.tables
      .filter((t) => t.zone !== "Warm" && t.capacity)
      .map((t) => {
        const requests = active.filter(
          (g) => g.warm && p.previousAssignments[g.id] === t.id,
        );
        return {
          id: t.id,
          count: requests.length,
          impact: requests.reduce(
            (n, g) =>
              n +
              (g.priority === "high" ? 4 : 1) * (t.zone === "Draught" ? 3 : 2),
            0,
          ),
        };
      })
      .sort((a, b) => b.impact - a.impact)[0];
    const hint =
      placement?.count && (goal === "comfort" || goal === "balanced")
        ? say(
            ` Try “Add heater to table ${placement.id}” for ${placement.count} unmet warmth requests.`,
            ` ${placement.count} मेहमानों के लिए “टेबल ${placement.id} पर हीटर लगाओ” आज़माएँ।`,
          )
        : "";
    const reason =
      (maxMoves === undefined
        ? ""
        : say("Move limit ", "अधिकतम बदलाव ") + maxMoves + " · ") +
      choices[best.strategy!][0] +
      " · " +
      say("satisfaction ", "संतुष्टि ") +
      (prev.score ?? "—") +
      " → " +
      (r.score ?? "—") +
      " · " +
      say("comfort ", "गर्मी ") +
      prev.winter.score +
      " → " +
      r.winter.score +
      say(" · Priority warmth ", " · प्राथमिक गर्मी ") +
      prev.winter.met +
      " → " +
      r.winter.met +
      "/" +
      r.winter.high +
      " · " +
      say("extra family tables ", "परिवार की अतिरिक्त टेबल ") +
      prev.winter.splits +
      " → " +
      r.winter.splits +
      " · " +
      r.moves +
      say(" moved", " बदले");
    if (
      value(best) < value(p) ||
      (value(best) === value(p) && (r.score ?? 0) <= (prev.score ?? 0))
    )
      return reply(
        say(
          "Keep this chart. No better result among ",
          "मौजूदा योजना रखें। बेहतर परिणाम नहीं मिला। ",
        ) +
          ranked.length +
          say(" feasible strategies. Best candidate: ", " विकल्प। ") +
          reason +
          hint,
      );
    show(best, reason, undefined, options, maxMoves);
    return reply(
      say("Recommended preview · ", "सुझाया गया पूर्वावलोकन · ") + reason,
    );
  }
  let input = p,
    move: Proposal["move"],
    strategy = p.strategy ?? "stable",
    summary = "";
  if (intent === "move" || intent === "warm") {
    if (!guest?.confirmed) return reply(need);
    if (intent === "move") {
      if (
        !all(
          "move|seat|shift|put|bithao|bhejo|बैठाओ|बैठाएं|ले जाओ|बिठाओ|place|transfer",
        )
      )
        return reply(help);
      if (tableIds.length !== 1 || !p.tables.some((t) => t.id === tableIds[0]))
        return reply(clarify);
      move = { id: guest.id, table: tableIds[0] };
      summary = label + " → T" + move.table;
    } else {
      input = {
        ...p,
        guests: p.guests.map((g) =>
          g === guest ? { ...g, warm: true, priority: "required" } : g,
        ),
      };
      summary = label + say(" · Require warm zone", " · गर्म सीट अनिवार्य");
    }
  } else if (intent === "heat" || intent === "fail") {
    if (guest || !/heater|हीटर/.test(q)) return reply(help);
    if (
      !all(
        "failed|failure|break|breaks|off|band|kharab|बंद|खराब|stop working|stops working|add|on|chalu|lagao|लगाओ|चालू",
      )
    )
      return reply(clarify);
    const numbers = q.match(/\d+/g) ?? [];
    if (
      !tableIds.length ||
      numbers.length !== tableIds.length ||
      tableIds.some((id) => !p.tables.some((t) => t.id === id && t.capacity))
    )
      return reply(clarify);
    const zone = intent === "heat" ? "Warm" : "Indoor";
    if (
      intent === "fail" &&
      p.tables.some((t) => tableIds.includes(t.id) && t.zone !== "Warm")
    )
      return reply(
        say(
          "Only a warm table can lose a heater.",
          "केवल गर्म टेबल का हीटर बंद किया जा सकता है।",
        ),
      );
    input = {
      ...p,
      tables: p.tables.map((t) =>
        tableIds.includes(t.id) ? { ...t, zone } : t,
      ),
    };
    summary = "T" + tableIds.join(", T") + " → " + zone;
  } else if (intent === "confirm") {
    if (
      !all(
        "confirm|कन्फर्म|आ रहे|आ रहा|aa rahe|aa rahi|coming|rsvp yes|aa raha|पुष्टि",
      )
    )
      return reply(help);
    const pending = p.guests.filter((g) => !g.confirmed);
    const matches = guest
      ? pending.filter((g) => g === guest)
      : all("all|sabko|सभी")
        ? pending
        : pending.filter((g) =>
            [g.family, g.name.split(" ").at(-1) ?? ""].some(
              (x) => clean(x).length > 1 && has(clean(x)),
            ),
          );
    const count = !ids.length && q.match(/\d+/)?.[0];
    if (!matches.length || (count && +count !== matches.length))
      return reply(
        say(
          "No exact match for that pending party. Use a pending #ID, surname or “confirm all”.",
          "लंबित मेहमान का सही नाम या #ID दें।",
        ),
      );
    input = {
      ...p,
      guests: p.guests.map((g) =>
        matches.includes(g) ? { ...g, confirmed: true } : g,
      ),
    };
    summary =
      say("Confirm ", "पुष्टि ") +
      matches.length +
      " · " +
      matches
        .slice(0, 3)
        .map((g) => g.name)
        .join(", ") +
      (matches.length > 3 ? "…" : "");
  } else return reply(help);
  const result = await solve(input, strategy, move);
  if (!result.plan)
    return reply(say("No change. ", "बदलाव नहीं हुआ। ") + result.message);
  show(result.plan, summary, move);
  return reply(
    say("Preview only · ", "केवल पूर्वावलोकन · ") +
      summary +
      " · " +
      rating(result.plan, p).moves +
      say(" moved. Review below.", " सीटें बदलीं। नीचे जाँचें।"),
    guest?.id,
  );
}

export function Assistant(props: Props) {
  const remote = cloud && props.wedding.id !== "demo";
  const [goal, focus] = useState("Improve warmth"),
    [limit, cap] = useState("3");
  const [mode, choose] = useState(false);
  const [opened, toggle] = useState(props.startOpen);
  async function coach(q: string): Promise<Reply> {
    if (remote) {
      try {
        const result = await request("ask", {
          question: q,
          id: props.wedding.id,
          revision: props.wedding.revision,
        });
        return { text: result.answer, tool: result.tool };
      } catch (e) {
        return {
          text: e instanceof Error ? e.message : "Cloud coach unavailable.",
        };
      }
    }
    const { guests, tables, previousAssignments: a } = props.plan;
    const active = guests.filter((g) => g.confirmed);
    const counts = {
      confirmed: active.length,
      pending: guests.length - active.length,
      tables: tables.length,
      seats: tables.reduce((n, t) => n + t.capacity, 0),
      accessiblePositions: tables.reduce((n, t) => n + t.slots, 0),
      accessRequests: active.filter((g) => g.access).length,
      unmetWarmth: active.filter(
        (g) =>
          g.warm && !tables.some((t) => t.id === a[g.id] && t.zone === "Warm"),
      ).length,
    };
    try {
      const res = await fetch("/local-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, counts }),
        signal: AbortSignal.timeout(95000),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.answer) {
          const facts = `Saved snapshot · ${counts.tables} tables · ${counts.seats} seats · ${counts.confirmed} confirmed · ${counts.pending} pending · ${counts.accessRequests} accessibility requests · ${counts.unmetWarmth} unmet warmth requests`;
          return { text: facts + "\nOn-device advice · " + data.answer };
        }
      }
    } catch {}
    return {
      text: "On-device model unavailable. Use Seating commands for verified recommendations.",
    };
  }
  const [messages, set] = useState<{ q: string; a: string; tool?: Strategy }[]>(
      [],
    ),
    [pending, wait] = useState(""),
    [last, remember] = useState(""),
    [input, type] = useState("");
  const [historyError, historyWarn] = useState("");
  useEffect(() => {
    if (!remote) return;
    let live = true;
    request("history", { id: props.wedding.id })
      .then((data) => {
        if (live) set((old) => [...data.messages, ...old].slice(-10));
      })
      .catch(() => {
        if (live) historyWarn("Could not load chat history.");
      });
    return () => {
      live = false;
    };
  }, [props.wedding.id]);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, pending]);
  useEffect(() => remember(""), [props.plan]);
  const disabled = props.busy || props.draft || !!pending;
  async function ask(q: string, runTool = false) {
    if (disabled || !q.trim() || pending) return;
    type("");
    wait(q);
    if (!mode || runTool) props.working(true);
    try {
      const result =
        mode && !runTool ? await coach(q) : await answer(q, last, props);
      remember(result.context ?? "");
      set((m) => [...m.slice(-9), { q, a: result.text, tool: result.tool }]);
    } catch {
      set((m) => [
        ...m.slice(-9),
        {
          q,
          a: "Local solver unavailable. Your chart is unchanged. Please retry.",
        },
      ]);
    } finally {
      wait("");
      if (!mode || runTool) props.working(false);
    }
  }
  return (
    <details
      className="assistant"
      open={opened}
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>
        <Sparkles /> Shaadi Assistant{" "}
        <span>
          {remote || import.meta.env.VITE_API_BASE ? "Cloud" : "Local"} ·
          English / हिन्दी / Hinglish
        </span>
      </summary>
      <div className="actions modes">
        <button
          aria-pressed={!mode}
          disabled={disabled}
          onClick={() => choose(false)}
        >
          Seating commands
        </button>
        {(!import.meta.env.VITE_API_BASE || remote) && (
          <button
            aria-pressed={mode}
            disabled={disabled || (cloud && !remote)}
            onClick={() => choose(true)}
          >
            Planning coach
          </button>
        )}
      </div>
      {historyError && <p role="alert">{historyError}</p>}
      {mode && remote ? (
        <p>
          Bedrock processes your question, recent messages and aggregate counts
          across Asia Pacific. Avoid names and personal details. The last eight
          coach exchanges expire after 30 days. Up to 20 requests per organizer
          and 100 across the app each UTC month. Advice does not change the
          plan.
        </p>
      ) : mode ? (
        <p>
          Ask open-ended planning questions. Your Mac’s model receives your
          question and general seating conditions. Advice may contain errors and
          never edits your chart.
        </p>
      ) : (
        <p>
          Ask about the saved chart, request a preview or get a recommendation.
          Use exact names or #IDs. Recommendations compare four strategies
          against keeping this chart unchanged. Review each change before
          accepting.
        </p>
      )}
      {!mode && (
        <div className="guided">
          <label>
            Planning goal
            <select
              disabled={disabled}
              value={goal}
              onChange={(e) => focus(e.target.value)}
            >
              {[
                "Improve warmth",
                "Keep families together",
                "Suggest improvements",
              ].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            Move at most
            <select
              disabled={disabled}
              value={limit}
              onChange={(e) => cap(e.target.value)}
            >
              {["0", "1", "3", "5", "10", "20", ""].map((n) => (
                <option key={n} value={n}>
                  {n ? n + " guest" + (n === "1" ? "" : "s") : "No limit"}
                </option>
              ))}
            </select>
          </label>
          <button
            className="primary"
            disabled={disabled || !props.plan.guests.some((g) => g.confirmed)}
            onClick={() =>
              ask(goal + (limit ? " with at most " + limit + " moves" : ""))
            }
          >
            Find best plan
          </button>
        </div>
      )}
      <div className="prompts">
        {(mode
          ? [
              "What should I check first?",
              "Make a wedding day seating checklist",
              "How can I prepare for late RSVPs?",
            ]
          : [
              ...(props.guided
                ? [
                    ...(props.plan.guests.some(
                      (g) => g.group === "M" && !g.confirmed,
                    )
                      ? ["Malhotra family ke 4 aur log aa rahe hain"]
                      : []),
                    "How many wheelchair spaces are available?",
                    "Prioritize winter comfort",
                    "Why is #1 here?",
                  ]
                : []),
              "How many seats are free?",
              "स्कोर कम क्यों है?",
              "Table 1 ka heater band ho gaya",
              "Suggest improvements",
            ]
        ).map((q) => (
          <button key={q} disabled={disabled} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>
      <div role="log" ref={log} aria-live="polite">
        {messages.map(({ q, a, tool }, i) => (
          <div key={i}>
            <div>{q}</div>
            <p>{a}</p>
            {tool && Object.hasOwn(choices, tool) && (
              <button
                disabled={disabled}
                onClick={() =>
                  ask(
                    {
                      stable: "Minimize moves",
                      comfort: "Prioritize winter comfort",
                      family: "Keep families together",
                      balanced: "Suggest improvements",
                    }[tool],
                    true,
                  )
                }
              >
                Compare seating · {choices[tool][0]}
              </button>
            )}
          </div>
        ))}
        {pending && (
          <p>
            {pending} ·{" "}
            {mode
              ? "Preparing advice for this snapshot…"
              : "Checking the local plan…"}
          </p>
        )}
      </div>
      <Voice receive={type} disabled={disabled} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <input
          aria-label="Ask Shaadi Assistant"
          placeholder={mode ? "Ask a planning question" : "Move #6 to table 2"}
          maxLength={240}
          disabled={disabled}
          value={input}
          onChange={(e) => type(e.target.value)}
        />
        <button className="primary" disabled={disabled || !input.trim()}>
          <Send /> Ask
        </button>
      </form>
      {props.draft && <p>Accept or discard the preview below to continue.</p>}
      {messages.length > 0 && (
        <button
          disabled={!!pending}
          onClick={async () => {
            if (remote) {
              try {
                await request("clear", { id: props.wedding.id });
                historyWarn("");
              } catch {
                historyWarn("Could not clear chat. Please retry.");
                return;
              }
            }
            set([]);
            remember("");
          }}
        >
          Clear chat
        </button>
      )}
    </details>
  );
}
