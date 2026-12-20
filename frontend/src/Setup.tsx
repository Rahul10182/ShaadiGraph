/** @jsxImportSource ./locale */
import { useState, useEffect, useRef } from "react";
import type { Wedding } from "./Organizer";
import type { Guest } from "./Guests";
import type { Plan } from "./Venue";
import { rating, type Comparison, ComparisonList } from "./Insights";
import { choices, type Strategy } from "./Winter";
import { guestFile } from "./guestFile";
import "./setup.css";

export function bestOf(items: Comparison[], base: Plan) {
  const ranked = items.flatMap((item) =>
    item.plan ? [{ plan: item.plan, ...rating(item.plan, base) }] : [],
  );
  return ranked.sort(
    (a, b) =>
      (b.score ?? 0) - (a.score ?? 0) ||
      a.moves - b.moves ||
      a.winter.splits - b.winter.splits,
  )[0]?.plan;
}

export async function comparePlans(input: Plan, progress: (n: number) => void) {
  const list: Comparison[] = [];
  for (const strategy of Object.keys(choices) as Strategy[]) {
    progress(list.length + 1);
    const response = await fetch(
      (import.meta.env.VITE_API_BASE || "") + "/api/solve",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, strategy }),
        signal: AbortSignal.timeout(30000),
      },
    );
    if (!response.ok) throw Error("Solver unavailable. Please retry.");
    const d = await response.json();
    if (!d.assignments && d.status !== "timeout")
      throw Error(d.issues.join(" "));
    list.push({
      strategy,
      message: d.assignments
        ? d.status + " · " + d.elapsedMs + " ms"
        : d.issues.join(" "),
      plan: d.assignments
        ? { ...input, strategy, previousAssignments: d.assignments }
        : undefined,
    });
  }
  if (!list.some((x) => x.plan)) throw Error("Search timed out. Try again.");
  return list;
}

function recommend(guests: Guest[], size: number) {
  const active = guests.filter((g) => g.confirmed);
  // Estimate capacity by packing families together before the exact solver runs.
  const units = new Map<string, Guest[]>();
  for (const g of active) {
    const k = g.family
      ? "family:" + g.family
      : g.group
        ? "group:" + g.group
        : "guest:" + g.id;
    units.set(k, [...(units.get(k) ?? []), g]);
  }
  const groups = Array.from(units.values()).flatMap((group) =>
    Array.from({ length: Math.ceil(group.length / size) }, (_, i) =>
      group.slice(i * size, (i + 1) * size),
    ),
  );
  const heat = (v: Guest[]) => v.some((g) => g.warm);
  const access = (v: Guest[]) => v.filter((g) => g.access).length;
  const slots = Math.min(
    size,
    Math.max(access(active) > 1 ? 2 : 1, ...groups.map(access)),
  );
  const packed: Guest[][] = [];
  groups.sort(
    (a, b) =>
      Number(heat(b)) - Number(heat(a)) ||
      access(b) - access(a) ||
      b.length - a.length,
  );
  for (const group of groups) {
    const match = packed.find(
      (v) =>
        v.length + group.length <= size &&
        access(v) + access(group) <= slots &&
        !v.some((g) =>
          group.some((h) => g.avoid.includes(h.id) || h.avoid.includes(g.id)),
        ),
    );
    if (match) match.push(...group);
    else packed.push([...group]);
  }
  const warmth = packed.filter(heat).length;
  const accessible = packed.filter(access).length;
  const count = Math.min(
    100,
    Math.max(1, Math.ceil(guests.length / size), packed.length),
  );
  return {
    count,
    warm: Math.min(count, warmth),
    accessible: Math.min(count, accessible),
    slots,
  };
}
export function Setup({
  cancel,
  create,
  error,
}: {
  cancel: () => void;
  create: (w: Wedding) => Promise<void>;
  error: string;
}) {
  const [step, go] = useState(0),
    [guests, setGuests] = useState<Guest[]>([]),
    [name, title] = useState(""),
    [date, day] = useState(""),
    [venue, place] = useState("");
  const [size, resize] = useState(10),
    [config, set] = useState({ count: 10, warm: 3, accessible: 3, slots: 2 });
  const [warning, warn] = useState(""),
    [progress, work] = useState(0),
    [plans, results] = useState<Comparison[]>([]),
    [winner, pick] = useState<Plan>();
  const panel = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (panel.current) {
      if (!panel.current.open) panel.current.showModal();
      panel.current.scrollTop = 0;
    }
  }, [step]);
  const active = guests.filter((g) => g.confirmed),
    needs = active.filter((g) => g.access).length;
  const { count, warm, accessible, slots } = config;
  const tables = Array.from({ length: Math.min(100, count) }, (_, i) => ({
    id: String(i + 1),
    capacity: size,
    zone: i < warm ? "Warm" : "Indoor",
    slots: i < accessible ? slots : 0,
  }));
  const input = { tables, guests, previousAssignments: {} };
  const suggested = recommend(
    guests,
    Math.min(50, Math.max(1, Math.floor(size))),
  );
  const fields = [
    ["count", "Number of tables", 1, 100],
    ["warm", "Warm tables", 0, count],
    ["accessible", "Accessible tables", 0, count],
    ["slots", "Wheelchair spaces per accessible table", 1, size],
  ] as const;
  const steps = [
    "Guest list",
    "Wedding details",
    "Venue",
    "Review requirements",
    "Seating plan",
  ];
  function next(n: number) {
    warn("");
    go(n);
  }
  async function submit() {
    if (step === 0) {
      if (guests.length) set(suggested);
      next(1);
      return;
    }
    if (step === 1) {
      if (!name.trim()) {
        warn("Enter a wedding name.");
        return;
      }
      next(2);
      return;
    }
    if (step === 2) {
      next(3);
      return;
    }
    if (step === 3 && guests.length) {
      try {
        warn("");
        const list = await comparePlans(input, work);
        results(list);
        pick(bestOf(list, input));
        next(4);
      } catch (e) {
        warn(e instanceof Error ? e.message : "Please retry.");
      } finally {
        work(0);
      }
      return;
    }
    await create({
      id: window.crypto.randomUUID(),
      name: name.trim(),
      venue: venue.trim(),
      date,
      revision: "",
      archived: false,
      custom: true,
      plan: winner && step === 4 ? winner : input,
    });
  }
  const warmGroups = new Set(
    active
      .filter((g) => g.priority === "required" && g.group)
      .map((g) => g.group),
  );
  const mandatoryWarm = active.filter(
    (g) => g.priority === "required" || warmGroups.has(g.group),
  ).length;
  const missing = [
    Math.max(0, active.length - size * count),
    Math.max(0, needs - accessible * slots),
    Math.max(0, mandatoryWarm - warm * size),
  ];
  const shortage = missing.some(Boolean);
  return (
    <dialog
      className="setup"
      ref={panel}
      onCancel={(e) => {
        e.preventDefault();
        if (!progress) cancel();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!progress && !(step === 3 && shortage)) submit();
        }}
      >
        <small>
          NEW WEDDING · {step + 1} / {guests.length || step === 0 ? 5 : 4}
        </small>
        <progress max={guests.length || step === 0 ? 5 : 4} value={step + 1} />
        <h2>{steps[step]}</h2>
        {step === 0 && (
          <>
            <p>
              Start with a CSV to get venue suggestions, or add guests later.
            </p>
            <a href="/template.csv" download>
              Download CSV template
            </a>
            <label>
              Guest CSV
              <input
                type="file"
                accept=".csv"
                disabled={!!progress}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  warn("");
                  work(-1);
                  setGuests([]);
                  try {
                    const list = await guestFile(f);
                    if (list.length > 500)
                      throw Error("Use at most 500 invitations.");
                    setGuests(list);
                  } catch (err) {
                    warn(String(err));
                  } finally {
                    work(0);
                  }
                }}
              />
            </label>
          </>
        )}
        {step === 1 && (
          <>
            <label>
              Wedding name
              <input
                autoFocus
                name="name"
                required
                maxLength={90}
                value={name}
                onChange={(e) => title(e.target.value)}
              />
            </label>
            <label>
              Date (optional)
              <input
                name="date"
                type="date"
                value={date}
                onChange={(e) => day(e.target.value)}
              />
            </label>
            <label>
              Venue (optional)
              <input
                name="venue"
                maxLength={100}
                value={venue}
                onChange={(e) => place(e.target.value)}
              />
            </label>
          </>
        )}
        {step === 2 && (
          <>
            <p>
              Use the actual venue limits. Suggestions allow for pending guests
              and aim to keep families together.
            </p>
            <label>
              Seats per table
              <input
                name="capacity"
                required
                type="number"
                min="1"
                max="50"
                value={size || ""}
                onFocus={(e) => e.target.select()}
                onChange={(e) => resize(Number(e.target.value))}
              />
            </label>
            {guests.length > 0 && (
              <button
                type="button"
                disabled={size < 1 || size > 50}
                onClick={() => set(suggested)}
              >
                Use suggestions · {suggested.count} tables · {suggested.warm}{" "}
                warm · {suggested.accessible} accessible
              </button>
            )}
            {fields.map(([key, label, min, max]) => (
              <label key={key}>
                {label}
                <input
                  required
                  name={key === "count" ? "tables" : key}
                  type="number"
                  min={min}
                  max={max}
                  onFocus={(e) => e.target.select()}
                  value={Number.isNaN(config[key]) ? "" : config[key]}
                  onChange={(e) =>
                    set({ ...config, [key]: e.target.valueAsNumber })
                  }
                />
              </label>
            ))}
          </>
        )}
        {step !== 1 && !!guests.length && (
          <p className="setupStats">
            {guests.length} invited · {active.length} confirmed · {needs}{" "}
            wheelchair spaces needed · {active.filter((g) => g.warm).length}{" "}
            warmth requests
          </p>
        )}
        {(step === 2 || step === 3) && (
          <>
            <p>
              {count} × {size} = {count * size} seats · {warm * size} warm ·{" "}
              {accessible * slots} accessible
            </p>
            {step === 3 && (
              <p>
                Warm tables and wheelchair spaces start at table 1 and overlap.
                Confirm these arrangements with the venue. You can edit
                individual tables later.
              </p>
            )}
          </>
        )}
        {step === 3 && shortage && (
          <div role="alert">
            {missing[2] > 0 && warmGroups.size > 0 && (
              <p>
                Required warmth includes guests who must sit with the same
                group.
              </p>
            )}
            {missing.map(
              (n, i) =>
                n > 0 && (
                  <p key={i}>
                    {n}{" "}
                    {
                      [
                        "more seats needed",
                        "more accessible spaces needed",
                        "more required warm seats needed",
                      ][i]
                    }
                  </p>
                ),
            )}
            <button
              type="button"
              onClick={() => {
                set(suggested);
                next(2);
              }}
            >
              Review suggested venue
            </button>
          </div>
        )}
        {step === 3 && !!guests.length && (
          <p>
            Compares four strategies and recommends the highest satisfaction
            score. Review before saving.
          </p>
        )}
        {step === 4 && winner && (
          <>
            <p>
              {Object.keys(winner.previousAssignments).length} seated ·{" "}
              {choices[winner.strategy!][0]} ·{" "}
              {rating(winner, input).score ?? "—"}% satisfaction
            </p>
            <p>
              {
                active.filter(
                  (g) =>
                    g.warm &&
                    winner.tables.find(
                      (t) => t.id === winner.previousAssignments[g.id],
                    )?.zone === "Warm",
                ).length
              }{" "}
              / {active.filter((g) => g.warm).length} warmth requests met ·{" "}
              {rating(winner, input).winter.splits} extra family tables
            </p>
            {active.some(
              (g) =>
                g.warm &&
                winner.tables.find(
                  (t) => t.id === winner.previousAssignments[g.id],
                )?.zone !== "Warm",
            ) && (
              <button type="button" onClick={() => next(2)}>
                Review warm tables
              </button>
            )}
            <details>
              <summary>Compare all strategies</summary>
              <ComparisonList
                base={input}
                items={plans}
                pick={pick}
                selected={winner.strategy}
              />
            </details>
          </>
        )}
        {(warning || error) && <p role="alert">{warning || error}</p>}
        {warning && step === 3 && (
          <div className="actions">
            <button
              type="button"
              onClick={() => {
                set(suggested);
                next(2);
              }}
            >
              Review suggested venue
            </button>
            <button type="button" onClick={() => next(0)}>
              Replace CSV
            </button>
            <button type="button" onClick={() => next(2)}>
              Adjust venue
            </button>
          </div>
        )}
        {progress > 0 && (
          <p role="status">Comparing strategies · {progress}/4</p>
        )}
        <div className="actions">
          <button type="button" disabled={!!progress} onClick={cancel}>
            Cancel
          </button>
          {step > 0 && (
            <button
              type="button"
              disabled={!!progress}
              onClick={() => next(step - 1)}
            >
              Back
            </button>
          )}
          <button
            className="primary"
            disabled={!!progress || (step === 3 && shortage)}
          >
            {step === 0 && !guests.length
              ? "Add guests later"
              : step < 3
                ? "Continue"
                : step === 3 && guests.length
                  ? "Generate best seating plan"
                  : "Create wedding"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
