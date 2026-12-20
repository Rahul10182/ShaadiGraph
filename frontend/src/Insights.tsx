/** @jsxImportSource ./locale */
import { useState, useEffect, useRef } from "react";
import { Minus, Plus, Maximize, Minimize, Play } from "lucide-react";
import type { Plan, Table } from "./Venue";
import { measure, choices, type Strategy } from "./Winter";
import type { differences } from "./Review";

export function rating(p: Plan, baseline: Plan) {
  const seats = p.previousAssignments,
    old = baseline.previousAssignments;
  const active = p.guests.filter((g) => g.confirmed);
  const families = new Map<string, string[]>();
  let moves = 0,
    existing = 0,
    protectedCount = 0,
    optional = 0;
  for (const g of active) {
    if (Object.hasOwn(old, g.id)) {
      existing++;
      if (old[g.id] !== seats[g.id]) moves++;
    }
    if (g.family)
      families.set(g.family, [...(families.get(g.family) ?? []), seats[g.id]]);
    if (g.warm && !g.avoidDraft && g.priority !== "required") {
      optional++;
      if (p.tables.find((t) => t.id === seats[g.id])?.zone !== "Draught")
        protectedCount++;
    }
  }
  let pairs = 0,
    together = 0;
  for (const ids of families.values())
    for (let i = 0; i < ids.length; i++)
      for (let j = 0; j < i; j++) {
        pairs++;
        if (ids[i] === ids[j]) together++;
      }
  const winter = measure(p);
  const parts: [string, number, number | null][] = [
    [
      "Winter comfort",
      35,
      winter.score === "—" ? null : parseInt(winter.score),
    ],
    ["Family pairs together", 30, pairs ? (100 * together) / pairs : null],
    [
      "Unchanged seats",
      20,
      existing ? (100 * (existing - moves)) / existing : null,
    ],
    [
      "Shelter preference",
      15,
      optional ? (100 * protectedCount) / optional : null,
    ],
  ];
  const weight = parts.reduce((s, [, w, v]) => s + (v === null ? 0 : w), 0);
  const score = weight
    ? Math.round(parts.reduce((s, [, w, v]) => s + w * (v ?? 0), 0) / weight)
    : null;
  return { parts, score, moves, winter };
}
export function Insights({
  plan,
  base,
  filter,
}: {
  plan: Plan;
  base: Plan;
  filter: (v: string) => void;
}) {
  const { parts, score } = rating(plan, base);
  return (
    <section className="insights">
      <div
        className="ring"
        style={{
          background:
            "conic-gradient(#f7cc87 " + (score ?? 0) + "%,#ffffff26 0)",
        }}
      >
        <strong>{score === null ? "—" : score + "%"}</strong>
      </div>
      <div>
        <small>SEATING SATISFACTION</small>
        <details>
          <summary>Score breakdown</summary>
          {parts.map(([label, w, v]) => (
            <p key={label}>
              {label} ({w}%) · {v === null ? "—" : Math.round(v) + "%"}
            </p>
          ))}
          <p>
            Family pairs count when seated together. Stability compares
            returning guests with the saved chart before this change. Shelter
            rewards keeping guests who prefer warmth away from draughts when
            protection is optional. Missing factors are excluded and weights
            rescaled. This estimate never overrides seating rules.
          </p>
        </details>
      </div>
      <div className="zones">
        <small>ZONE OCCUPANCY · SELECT TO FILTER</small>
        {["Warm", "Indoor", "Draught"].map((z) => {
          const tables = plan.tables.filter((t) => t.zone === z),
            cap = tables.reduce((s, t) => s + t.capacity, 0),
            used = Object.values(plan.previousAssignments).filter((id) =>
              tables.some((t) => t.id === id),
            ).length;
          return (
            <button key={z} onClick={() => filter(z)}>
              {z}
              <span>
                <i style={{ width: (cap ? (100 * used) / cap : 0) + "%" }} />
              </span>
              {used}/{cap}
            </button>
          );
        })}
      </div>
    </section>
  );
}
export type Comparison = { strategy: Strategy; plan?: Plan; message: string };
export function ComparisonList({
  items,
  base,
  pick,
  selected,
}: {
  selected?: Strategy;
  items: Comparison[];
  base: Plan;
  pick: (p: Plan, msg: string) => void;
}) {
  return (
    <div className="strategyCards">
      {items.map(({ strategy, plan, message }) => {
        const r = plan && rating(plan, base);
        return (
          <button
            type="button"
            aria-pressed={selected ? selected === strategy : undefined}
            key={strategy}
            disabled={!plan}
            onClick={() => plan && pick(plan, message)}
          >
            <b>{choices[strategy][0]}</b>
            {r && (
              <>
                <strong>
                  {r.score === null ? "—" : r.score + "%"} satisfaction
                </strong>
                {r.moves} moved · {r.winter.splits} extra family tables
                <br /> {r.winter.score} comfort
              </>
            )}
            <span>{message}</span>
          </button>
        );
      })}
    </div>
  );
}
export function blocked(p: Plan, id: string, t: Table) {
  const guest = p.guests.find((g) => g.id === id);
  if (!guest) return "";
  const src = p.previousAssignments[id];
  if (src === t.id) return "Current table";
  if (t.locked || p.tables.find((x) => x.id === src)?.locked)
    return "Locked table";
  const group = p.guests.filter(
    (g) =>
      g.confirmed && (g.id === id || (guest.group && g.group === guest.group)),
  );
  if (group.length > t.capacity) return "Insufficient group capacity";
  if (group.filter((g) => g.access).length > t.slots)
    return "Insufficient accessible positions";
  if (group.some((g) => g.priority === "required") && t.zone !== "Warm")
    return "Warm table required";
  if (group.some((g) => g.avoidDraft) && t.zone === "Draught")
    return "Draught protection required";
  return "";
}
export function Floor({
  rows,
  children,
}: {
  rows: ReturnType<typeof differences>;
  children: React.ReactNode;
}) {
  const [zoom, scale] = useState(100),
    [full, expand] = useState(false),
    [play, replay] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const moves = rows.filter((r) => r.from && r.to);
  const signature = JSON.stringify(moves);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") expand(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (
      !el ||
      !el.animate ||
      !moves.length ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const rect = el.getBoundingClientRect();
    const tokens: HTMLElement[] = [];
    moves.forEach(({ from, to, name }, i) => {
      const center = (id: string) =>
        el
          .querySelector('[data-seat="' + CSS.escape(id) + '"]')
          ?.getBoundingClientRect();
      const a = center(from),
        b = center(to);
      if (!a || !b) return;
      const token = document.createElement("span");
      token.className = "traveller";
      token.setAttribute("aria-hidden", "true");
      token.textContent = name
        .split(" ")
        .slice(0, 2)
        .map((v) => v[0])
        .join("");
      el.appendChild(token);
      tokens.push(token);
      const frame = (r: DOMRect) => ({
        transform:
          "translate(" +
          (r.left + r.width / 2 - rect.left) +
          "px," +
          (r.top + r.height / 2 - rect.top) +
          "px)",
      });
      const animation = token.animate([frame(a), frame(b)], {
        fill: "backwards",
        duration: 1150,
        delay: i * Math.min(180, 3200 / moves.length),
        easing: "ease-in-out",
      });
      animation.onfinish = () => token.remove();
    });
    return () => tokens.forEach((t) => t.remove());
  }, [signature, play, zoom, full]);
  return (
    <div
      className={full ? "floor expanded" : "floor"}
      onClickCapture={(e) => {
        if (full && (e.target as Element).closest("[data-seat]")) {
          expand(false);
          window.requestAnimationFrame?.(() =>
            document
              .querySelector("aside")
              ?.scrollIntoView?.({ block: "start" }),
          );
        }
      }}
    >
      <div className="maptools">
        <button
          aria-label="Zoom out"
          disabled={zoom === 100}
          onClick={() => scale(zoom - 25)}
        >
          <Minus />
        </button>
        <button onClick={() => scale(100)}>{zoom}%</button>
        <button
          aria-label="Zoom in"
          disabled={zoom === 225}
          onClick={() => scale(zoom + 25)}
        >
          <Plus />
        </button>
        <button
          aria-label={full ? "Exit full screen" : "Full screen"}
          onClick={() => expand(!full)}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
        {!!moves.length && (
          <button onClick={() => replay(play + 1)}>
            <Play />
            Replay moves
          </button>
        )}
      </div>
      <div
        className="viewport"
        onPointerDown={(e) => {
          if (
            zoom === 100 ||
            e.pointerType !== "mouse" ||
            e.button !== 0 ||
            (e.target as HTMLElement).closest("button")
          )
            return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          const v = e.currentTarget;
          if (v.hasPointerCapture?.(e.pointerId)) {
            v.scrollLeft -= e.movementX;
            v.scrollTop -= e.movementY;
          }
        }}
      >
        <div ref={ref} style={{ position: "relative", width: zoom + "%" }}>
          {children}
        </div>
      </div>
    </div>
  );
}
