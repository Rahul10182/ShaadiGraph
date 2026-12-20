/** @jsxImportSource ./locale */
import {
  Flower,
  ArrowRight,
  CalendarHeart,
  Flame,
  Accessibility,
  ShieldCheck,
  Snowflake,
  Sparkles,
} from "lucide-react";
import type { Plan } from "./Venue";
import { useEffect, useState } from "react";
import "./showcase.css";
import "./modes.css";

export type Mode = "demo" | "organizer" | "home";
export function ModePicker({ choose }: { choose: (m: Mode) => void }) {
  return (
    <main className="modePicker">
      <h2>
        <Flower /> ShaadiGraph
      </h2>
      <h1>Plan a winter wedding</h1>
      <p>Try the seating challenge or work on your own weddings.</p>
      <div className="modeCards">
        <section>
          <div className="miniHall" aria-hidden="true">
            {Array.from({ length: 40 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
          <small>400 GUESTS · 40 TABLES</small>
          <h2>Hackathon demo</h2>
          <p>
            Seat a late family together, keep guests warm and see exactly who
            needs to move.
          </p>
          <button onClick={() => choose("demo")}>
            Start demo <ArrowRight />
          </button>
          <span>Sample data resets when you leave.</span>
        </section>
        <section>
          <CalendarHeart className="modeCalendar" aria-hidden="true" />
          <small>YOUR WORKSPACE</small>
          <h2>Professional organizer</h2>
          <p>
            Manage weddings, design venues, send invitations and coordinate
            check-in with your team.
          </p>
          <button className="primary" onClick={() => choose("organizer")}>
            Open organizer <ArrowRight />
          </button>
          <span>Saved weddings stay in this browser.</span>
        </section>
      </div>
    </main>
  );
}

const challenges = [
  "Seat the family",
  "Heater failure",
  "Wheelchair access blocked",
  "Keep relatives apart",
];
const hints = [
  "Four relatives need one table. Their open seats are scattered.",
  "Switch off a heater and find the warmest available seats.",
  "A blocked aisle removes wheelchair spaces at an occupied table.",
  "Two relatives at the same table have asked to sit apart.",
];
const steps = [
  [
    "Meet the wedding",
    "396 guests are seated. Four members of the Malhotra family are still deciding.",
  ],
  [
    "Explore winter zones",
    "Warmer colours show heated tables. Blue marks cold air. The wheelchair symbol marks accessible tables.",
  ],
  [
    "A late family RSVP",
    "The Malhotras have confirmed. Four seats are free, but the family wants to sit together.",
  ],
  [
    "Find a new arrangement",
    "Check table limits, wheelchair access and family rules while moving as few guests as possible.",
  ],
  [
    "See the impact",
    "Switch between Before and After. The outlined tables changed. Accept the plan or discard it to try another scenario.",
  ],
];
export function DemoBar({
  busy,
  draft,
  reset,
  tour,
  start,
  run,
  flip,
  ask,
  canTour,
}: {
  busy: boolean;
  draft: boolean;
  reset: () => void;
  tour: number;
  start: (n: number) => void;
  run: (i: number) => void;
  flip: () => void;
  ask: () => void;
  canTour: boolean;
}) {
  const [present, set] = useState(false),
    [keys, toggle] = useState(false);
  function presentMode() {
    if (present) {
      set(false);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      return;
    }
    set(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  }
  useEffect(() => {
    const sync = () => set(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);
  useEffect(() => {
    const shortcuts = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.repeat ||
        document.querySelector("dialog[open],.floor.expanded") ||
        (e.target as HTMLElement)?.closest?.(
          "input,select,textarea,[contenteditable]",
        )
      )
        return;
      const k = e.key.toLowerCase();
      if (k === "escape") {
        if (keys) toggle(false);
        else if (tour >= 0) start(-1);
        else if (present) presentMode();
        return;
      }
      if (k === "f") presentMode();
      else if (k === "?") toggle((v) => !v);
      else if (busy) return;
      else if (k === "r") reset();
      else if (k === "a") ask();
      else if (k === "b" && draft) flip();
      else if (k === "t" && canTour) start(0);
      else if (/^[1-4]$/.test(k) && !draft) run(+k - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  });
  return (
    <div className={"judgeBar" + (present ? " presenting" : "")}>
      <h2>
        <Flower /> ShaadiGraph
      </h2>
      <button
        title={
          canTour
            ? "Start the five-step tour (T)"
            : "Reset the demo to start the tour"
        }
        disabled={!canTour && tour < 0}
        onClick={() => start(tour < 0 ? 0 : -1)}
      >
        {tour < 0 ? "Guided tour" : "End tour"}
      </button>
      <button
        onClick={presentMode}
        aria-pressed={present}
        title="Full-screen presentation (F)"
      >
        {present ? "Exit presentation" : "Present"}
      </button>
      <button
        disabled={busy}
        onClick={reset}
        title="Restore the sample wedding (R)"
      >
        Reset demo
      </button>
      <button
        aria-label="Keyboard shortcuts"
        aria-expanded={keys}
        onClick={() => toggle(!keys)}
      >
        ?
      </button>
      {keys && (
        <div className="keyHelp" role="region">
          <b>Keyboard shortcuts</b>
          <p>
            1–4 · Run a scenario
            <br />B · Before / after
            <br />T · Guided tour
            <br />A · Ask AI
            <br />F · Presentation
            <br />R · Reset demo
            <br />
            Esc · Close
          </p>
          <button onClick={() => toggle(false)}>Close</button>
        </div>
      )}
    </div>
  );
}

export function DemoGuide({
  current,
  base,
  preview,
  busy,
  run,
  stress,
  inspect,
  heat,
  ask,
  tour,
  start,
  summary,
  error,
  accepted,
}: {
  current: Plan;
  base: Plan;
  preview: boolean;
  busy: boolean;
  run: (i: number) => void;
  stress: () => void;
  inspect: (id: string) => void;
  heat: () => void;
  ask: () => void;
  tour: number;
  start: (n: number) => void;
  summary: string;
  error: string;
  accepted: boolean;
}) {
  const a = current.previousAssignments;
  const active = current.guests.filter((g) => g.confirmed);
  const waiting = current.guests.filter((g) => g.group === "M" && !g.confirmed);
  const warm = active.filter((g) => g.avoidDraft);
  const access = active.filter((g) => g.access);
  const pairs = active.flatMap((g) =>
    g.avoid.filter((id) => a[id]).map((id) => [g.id, id]),
  );
  const existing = active.filter((g) => base.previousAssignments[g.id]);
  const retained = existing.filter(
    (g) => base.previousAssignments[g.id] === a[g.id],
  ).length;
  const preserved = existing.length
    ? +((100 * retained) / existing.length).toFixed(2)
    : null;
  const unmet = active.filter(
    (g) =>
      g.warm && current.tables.find((t) => t.id === a[g.id])?.zone !== "Warm",
  );
  const [elapsed, time] = useState(0);
  useEffect(() => {
    if (!busy) {
      time(0);
      return;
    }
    const t = window.setInterval(() => time((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [busy]);
  const step = preview && tour >= 0 ? 4 : tour;
  const conflicts = pairs.filter(([l, r]) => a[l] === a[r]).length;
  const affectedAccess = access.filter(
    (g) =>
      base.tables.find((t) => t.id === base.previousAssignments[g.id])?.slots &&
      !current.tables.find((t) => t.id === base.previousAssignments[g.id])
        ?.slots,
  );
  const family = active.filter((g) => g.group === "M");
  const newlyApart = pairs.find(
    ([l, r]) =>
      base.previousAssignments[l] &&
      base.previousAssignments[l] === base.previousAssignments[r] &&
      a[l] !== a[r],
  );
  const lost = base.tables.filter(
    (t) =>
      t.zone === "Warm" &&
      current.tables.some((n) => n.id === t.id && n.zone !== "Warm"),
  );
  const gainedFamily =
    family.length &&
    family.every(
      (g) => !base.previousAssignments[g.id] && a[g.id] === a[family[0].id],
    );

  return (
    <section
      className="demoGuide"
      aria-label="Wedding challenge"
      aria-busy={busy}
    >
      <div className="demoStory">
        {busy ? (
          <div role="status">
            <h2>Finding seats…</h2>
            <p>Checking groups, access and warmth · {elapsed}s</p>
            <progress />
          </div>
        ) : step >= 0 ? (
          <div className="tourText">
            <small>GUIDED TOUR · {step + 1}/5</small>
            <h2>{steps[step][0]}</h2>
            <p>{steps[step][1]}</p>
            <div className="actions">
              {step < 4 && (
                <button
                  className="primary"
                  onClick={() => {
                    if (step === 3) run(0);
                    else start(step + 1);
                  }}
                >
                  {step === 3 ? "Seat the family" : "Next"}
                </button>
              )}
              <button onClick={() => start(-1)}>
                {step === 4 ? "Finish" : "Skip tour"}
              </button>
            </div>
          </div>
        ) : preview ? (
          <div>
            <small>PROPOSED PLAN</small>
            <h2>{summary}</h2>
          </div>
        ) : (
          <div>
            <small>WINTER WEDDING · 40 TABLES</small>
            <h2>Aarav &amp; Mira</h2>
            <p>
              {waiting.length
                ? "The Malhotras just replied"
                : "Choose a new challenge or reset the wedding."}
            </p>
          </div>
        )}
      </div>
      {!busy && step < 0 && !preview && (
        <div className="challengeList">
          {challenges.map((label, i) => (
            <button
              key={label}
              title={hints[i]}
              disabled={i === 0 && !waiting.length}
              onClick={() => run(i)}
            >
              <span aria-hidden="true" data-number={i + 1} />
              <div>
                <b>
                  {label}
                  {i === 0 && waiting.length
                    ? " (+" + waiting.length + ")"
                    : ""}
                </b>
                <small>{hints[i]}</small>
              </div>
            </button>
          ))}
        </div>
      )}
      {!busy && (preview || accepted) && (
        <div key={summary + preview} className="impact" role="status">
          <strong>{preserved === null ? "—" : preserved + "%"}</strong>
          <span>Existing seats preserved</span>
          {preserved !== null && (
            <div className="retention">
              <i style={{ width: preserved + "%" }} />
            </div>
          )}
          {!!gainedFamily && <p>Malhotra family · T{a[family[0].id]}</p>}
          {!!affectedAccess.length && (
            <p>
              Wheelchair access restored for {affectedAccess.length}{" "}
              {affectedAccess.length === 1 ? "guest" : "guests"}
            </p>
          )}
          {newlyApart && (
            <p>
              Now apart · T{a[newlyApart[0]]} &amp; T{a[newlyApart[1]]}
            </p>
          )}
          {!!lost.length && (
            <p>{lost.reduce((n, t) => n + t.capacity, 0)} fewer heated seats</p>
          )}

          <div className="demoResults">
            {active.length} seated · {active.length - existing.length} joining ·{" "}
            {existing.length - retained} moved{" "}
            <span>
              {retained}/{existing.length} unchanged
            </span>
          </div>
        </div>
      )}
      {!busy && (
        <div className="demoRules">
          {conflicts > 0 ? (
            <b className="risk">⚠ {conflicts} pair conflicts</b>
          ) : error ? (
            <b className="risk">⚠ Review the seating issue</b>
          ) : unmet.length ? (
            <button className="risk" onClick={() => inspect(unmet[0].id)}>
              ⚠ {unmet.length} warmth requests unmet
            </button>
          ) : (
            <b className="safe">✓ All warmth requests met</b>
          )}
          <button disabled={!warm.length} onClick={() => inspect(warm[0].id)}>
            <Snowflake />
            Away from cold air{" "}
            <b>
              {
                warm.filter(
                  (g) =>
                    current.tables.find((t) => t.id === a[g.id])?.zone !==
                    "Draught",
                ).length
              }
              /{warm.length}
            </b>
          </button>
          <button
            disabled={!access.length}
            onClick={() => inspect(access[0].id)}
          >
            <Accessibility />
            Wheelchair spaces{" "}
            <b>
              {access.length}/{current.tables.reduce((n, t) => n + t.slots, 0)}
            </b>
          </button>
          <button disabled={!pairs.length} onClick={() => inspect(pairs[0][0])}>
            <ShieldCheck />
            Pairs kept apart{" "}
            <b>
              {pairs.filter(([l, r]) => a[l] !== a[r]).length}/{pairs.length}
            </b>
          </button>
          {!preview && (
            <>
              <button onClick={heat}>
                <Flame />
                Winter map
              </button>
              <button onClick={ask}>
                <Sparkles />
                AI commands
              </button>
              <button onClick={stress}>Test a closed table</button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
