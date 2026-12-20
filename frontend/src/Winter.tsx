/** @jsxImportSource ./locale */
import { Thermometer, Info } from "lucide-react";
import type { Guest } from "./Guests";
import type { Plan, Table } from "./Venue";

export const choices = {
  stable: [
    "Minimum disruption",
    "Minimize moves first, then winter discomfort, then family splits.",
  ],
  comfort: [
    "Winter comfort",
    "Prioritize warmth and shelter, then minimize moves and family splits.",
  ],
  family: [
    "Family first",
    "Keep families together, then improve winter comfort and reduce moves.",
  ],
  balanced: [
    "Balanced",
    "Each move costs 2 points, each extra family table 3, plus winter discomfort.",
  ],
};
export type Strategy = keyof typeof choices;
export type Fix = {
  label: string;
  guests: Guest[];
  tables: Table[];
  assignments: Record<string, string>;
  status: string;
  elapsedMs: number;
  strategy: Strategy;
};
export function temperature(t: Table, tables: Table[]) {
  const i = t.position ?? tables.indexOf(t);
  const neighbours = tables.filter((other, index) => {
    const j = other.position ?? index;
    return (
      Math.abs((i % 8) - (j % 8)) +
        Math.abs(Math.floor(i / 8) - Math.floor(j / 8)) ===
      1
    );
  });
  const adjustment = neighbours.reduce(
    (s, n) => s + (n.zone === "Warm" ? 0.5 : n.zone === "Draught" ? -0.5 : 0),
    0,
  );
  return (t.zone === "Warm" ? 22 : t.zone === "Indoor" ? 18 : 14) + adjustment;
}
export function measure(plan: Plan) {
  let missed = 0,
    possible = 0,
    shelter = 0,
    high = 0,
    met = 0;
  const families = new Map<string, Set<string>>();
  for (const g of plan.guests.filter((g) => g.confirmed)) {
    const id = plan.previousAssignments[g.id];
    const t = plan.tables.find((t) => t.id === id)!;
    if (g.warm) {
      const weight = g.priority === "high" ? 4 : 1;
      possible += 3 * weight;
      missed += weight * (t.zone === "Draught" ? 3 : t.zone === "Warm" ? 0 : 2);
      if (g.priority === "high" || g.priority === "required") {
        high++;
        if (t.zone === "Warm") met++;
      }
    }
    if (g.avoidDraft) shelter++;
    if (g.family) {
      const seats = families.get(g.family) ?? new Set<string>();
      seats.add(id);
      families.set(g.family, seats);
    }
  }
  return {
    missed,
    score: possible
      ? Math.round((100 * (possible - missed)) / possible) + "%"
      : "—",
    shelter,
    high,
    met,
    splits: [...families.values()].reduce((s, f) => s + f.size - 1, 0),
  };
}
export function StrategyBar({
  simple = false,
  strategy,
  setStrategy,
  plan,
  draft,
  busy,
}: {
  strategy: Strategy;
  simple?: boolean;
  setStrategy: (s: Strategy) => void;
  plan: Plan;
  draft?: Plan;
  busy: boolean;
}) {
  const prev = measure(plan),
    after = draft ? measure(draft) : prev;
  return (
    <section className="strategies">
      <div className="strategyHead">
        <label>
          {simple ? "Seating priority" : "Optimization strategy"}
          <select
            disabled={busy || !!draft}
            value={strategy}
            onChange={(e) => setStrategy(e.target.value as Strategy)}
          >
            {Object.entries(choices).map(([key, [name]]) => (
              <option key={key} value={key}>
                {simple && key === "stable" ? "Move fewer guests" : name}
              </option>
            ))}
          </select>
        </label>
        <div>
          <b>Winter comfort</b>
          <strong>
            {draft && prev.score + " → "}
            {after.score}
          </strong>
        </div>
        <div>
          <b>Priority warmth</b>
          <strong>
            {draft &&
              (prev.met !== after.met || prev.high !== after.high) &&
              prev.met + "/" + prev.high + " → "}
            {after.met}/{after.high}
          </strong>
        </div>
        <div>
          <b>{simple ? "Away from cold air" : "Draught-free required"}</b>
          <strong>{after.shelter}</strong>
        </div>
        <div>
          <b>Extra family tables</b>
          <strong>
            {draft && prev.splits + " → "}
            {after.splits}
          </strong>
        </div>
      </div>
      <p>
        {choices[strategy][1]}{" "}
        {draft
          ? "Comparing saved → proposed."
          : simple
            ? "Use Improve seating to preview."
            : "Use Re-optimize to preview."}
      </p>
      <details>
        <summary>How scores work</summary>For each warmth request, indoor
        seating costs 2 points and a draught costs 3. High priority multiplies
        that cost by 4. The score is the percentage of possible discomfort
        avoided, rounded to the nearest percent. A dash means no warmth
        requests. Required warmth, draught avoidance, access, capacity, locks
        and mandatory group rules always apply.
      </details>
    </section>
  );
}
export function HeatControls({
  table,
  plan,
  disabled,
  apply,
}: {
  table: Table;
  plan: Plan;
  disabled: boolean;
  apply: (tables: Table[], label: string) => void;
}) {
  const people = plan.guests.filter(
    (g) => g.confirmed && plan.previousAssignments[g.id] === table.id,
  );
  return (
    <div className="heatControls">
      <div className="heatScale">
        <span>Draught · 14°</span>
        <span>Indoor · 18°</span>
        <span>Warm · 22°</span>
      </div>
      <p>
        A dot marks a recent sensor reading. Other temperatures are estimates.
        Each adjacent warm or draughty table shifts the estimate by ±0.5°.
        Seating rules use the zone.
      </p>
      <div className="thermalSelection">
        <Thermometer />
        <b>
          T{table.id} · {temperature(table, plan.tables)}°C
        </b>{" "}
        {people.filter((g) => g.warm).length} warmth requests
        <div className="actions">
          {["Warm", "Indoor", "Draught"]
            .filter((z) => z !== table.zone)
            .map((z) => (
              <button
                key={z}
                disabled={disabled || !table.capacity}
                onClick={() =>
                  apply(
                    plan.tables.map((t) =>
                      t.id === table.id ? { ...t, zone: z } : t,
                    ),
                    "T" + table.id + " · " + table.zone + " → " + z,
                  )
                }
              >
                {z === "Warm"
                  ? "Add heater"
                  : z === "Draught"
                    ? "Simulate draught"
                    : table.zone === "Warm"
                      ? "Heater failure"
                      : "Block draught"}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
export function Explanation({
  guest: g,
  plan,
  previous,
}: {
  guest: Guest;
  plan: Plan;
  previous?: Plan;
}) {
  const a = plan.previousAssignments;
  const t = plan.tables.find((v) => v.id === a[g.id])!;
  const active = plan.guests.filter((v) => v.confirmed);
  const here = active.filter((v) => a[v.id] === t.id);
  const exclusions = active.filter(
    (v) => g.avoid.includes(v.id) || v.avoid.includes(g.id),
  );
  const relatives = active.filter((v) => g.family && g.family === v.family);
  const group = here.filter((v) => g.group && g.group === v.group);
  const prior = previous?.previousAssignments[g.id];
  const cohort = g.group ? group : [g];
  const openWarm = plan.tables.filter((table) => {
    if (table.locked || table.zone !== "Warm" || table.id === t.id)
      return false;
    const assigned = active.filter((v) => a[v.id] === table.id);
    return (
      assigned.length + cohort.length <= table.capacity &&
      assigned.concat(cohort).filter((v) => v.access).length <= table.slots &&
      !assigned.some((v) =>
        cohort.some(
          (member) =>
            v.avoid.includes(member.id) || member.avoid.includes(v.id),
        ),
      )
    );
  });
  return (
    <section className="explain">
      <b>
        <Info /> {g.name} · #{g.id}
      </b>
      <p>
        Table {t.id} · {t.zone} · estimated {temperature(t, plan.tables)}°C
        {t.locked ? " · locked" : ""}
      </p>
      {previous && (
        <p>
          {prior
            ? prior === t.id
              ? "Kept the same table."
              : "Moved from table " + prior + "."
            : "Newly seated."}
        </p>
      )}
      <ul>
        <li>
          {here.length} of {t.capacity} seats occupied.
        </li>
        {g.warm ? (
          <li className={t.zone !== "Warm" ? "unmet" : ""}>
            {g.priority === "required"
              ? "Required"
              : g.priority === "high"
                ? "High priority"
                : "Standard"}{" "}
            warmth {t.zone === "Warm" ? "met" : "unmet"}.{" "}
            {t.zone !== "Warm" &&
              (t.locked
                ? "Table locked. Unlock to consider a move."
                : openWarm.length
                  ? "Space available at warm table " +
                    openWarm[0].id +
                    ". Preview a move to check."
                  : "No unlocked warm table fits without moving others. Try Winter comfort or add a heater.")}
          </li>
        ) : (
          <li>No warmth requested.</li>
        )}
        {g.avoidDraft && <li>Required draught protection met.</li>}
        {g.access && (
          <li>
            Accessible place allocated · {here.filter((v) => v.access).length}/
            {t.slots} used.
          </li>
        )}
        {g.group && (
          <li>
            Group {g.group} seated together ({group.length}).
          </li>
        )}
        {g.family && (
          <li>
            {relatives.filter((v) => a[v.id] === t.id).length} of{" "}
            {relatives.length} confirmed family members here.
          </li>
        )}
        {!!exclusions.length && (
          <li>
            Seated apart from{" "}
            {exclusions.map((v) => v.name + " (T" + a[v.id] + ")").join(", ")}.
          </li>
        )}
      </ul>
      <small>
        {plan.strategy ? choices[plan.strategy][0] : "Saved seating chart"}
      </small>
    </section>
  );
}
