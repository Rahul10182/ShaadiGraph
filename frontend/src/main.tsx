import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Flower,
  Download,
  Upload,
  Search,
  Accessibility,
  Users,
  Armchair,
  Flame,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import Papa from "papaparse";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/playfair-display/600.css";
import "./style.css";

import { Guests, type Guest, type Change } from "./Guests";
type Chart = Record<string, string>;
type Plan = {
  guests: Guest[];
  previousAssignments: Chart;
  tables: { id: string; capacity: number; slots: number; zone: string }[];
};
const demo: Plan = await fetch("/demo.json").then((r) => r.json());
const num = (id: string) => id.padStart(2, "0");
function Studio() {
  const [plan, set] = useState(demo),
    [draft, preview] = useState<Plan>(),
    [table, select] = useState("1");
  const [busy, working] = useState(false),
    [error, warn] = useState(""),
    [query, search] = useState(""),
    [info, note] = useState("");
  const [manager, manage] = useState<{ guest?: Guest }>();
  const [summary, describe] = useState("");
  const [view, highlight] = useState("All tables");
  const [custom, customize] = useState(false);
  const { guests, tables, previousAssignments: a } = draft ?? plan;
  const old = plan.previousAssignments;
  const seated = guests.filter((g) => g.confirmed);
  const here = seated.filter((g) => a[g.id] === table);
  const changed = seated.filter((g) => old[g.id] !== a[g.id]);
  const moves = changed.filter((g) => old[g.id]);
  const pending = guests.filter((g) => !g.confirmed);
  const warm = seated.filter((g) => g.warm);
  const selected = tables.find((t) => t.id === table)!;
  const hits = query.trim()
    ? seated.filter((g) =>
        g.name.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : here;
  async function solve(list: Guest[], fresh = false, change?: Change) {
    working(true);
    warn("");
    search("");
    try {
      const r = await fetch(
        (import.meta.env.VITE_API_BASE || "") +
          (change ? "/api/guests" : "/api/solve"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            change,
            guests: list,
            tables,
            previousAssignments: fresh ? {} : old,
          }),
        },
      );
      if (!r.ok) {
        warn(
          r.status === 429
            ? "Too many requests. Wait a moment and retry."
            : "Solver unavailable. Try again shortly.",
        );
        return;
      }
      const data = await r.json();
      if (!data.assignments) {
        warn(data.issues.join(" "));
        return;
      }
      const next: Plan = {
        guests: data.guests ?? list,
        tables,
        previousAssignments: data.assignments,
      };
      note(data.status + " · " + data.elapsedMs + " ms");
      if (fresh) {
        set(next);
        customize(true);
      } else preview(next);
      describe(
        change
          ? { add: "Add ", update: "Update ", remove: "Remove " }[
              change.action
            ] +
              change.guest.name +
              (change.action === "remove"
                ? ""
                : change.guest.confirmed
                  ? " · confirmed"
                  : " · pending")
          : "Seating preview",
      );
      manage(undefined);
      highlight("All tables");
      select(
        data.assignments[
          change?.id ??
            next.guests.find(
              (g) => g.confirmed && old[g.id] !== data.assignments[g.id],
            )?.id ??
            ""
        ] ?? "1",
      );
    } catch {
      warn("Could not reach the solver. Retry in a moment.");
    } finally {
      working(false);
    }
  }
  async function load(file: File) {
    try {
      const rows = Papa.parse<Record<string, string>>(await file.text(), {
        header: true,
        skipEmptyLines: "greedy",
      });
      if (rows.errors.length || !rows.data.length)
        throw Error("Check CSV headers and row lengths.");
      const list = rows.data.map((r, i) => {
        if (
          !r.guest_id?.trim() ||
          !r.name?.trim() ||
          ![r.confirmed, r.needs_access, r.prefers_warm].every(
            (v) => v === "1" || v === "0",
          )
        )
          throw Error("Check ID, name and 0/1 flags on row " + (i + 2));
        return {
          id: r.guest_id.trim(),
          name: r.name.trim(),
          confirmed: r.confirmed === "1",
          access: r.needs_access === "1",
          warm: r.prefers_warm === "1",
          family: r.family_id || "",
          group: r.together_id || "",
          avoid: (r.avoid_ids || "").split("|").filter(Boolean),
        };
      });
      await solve(list, true);
    } catch (e) {
      warn(String(e));
    }
  }
  function download() {
    const csv = Papa.unparse(
      seated
        .map((g) => ({ table: a[g.id], guest_id: g.id, name: g.name }))
        .sort((x, y) => +x.table - +y.table),
      { escapeFormulae: true },
    );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "seating.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <>
      <header>
        <h2>
          <Flower /> ShaadiGraph
        </h2>
        <div className="actions">
          <button
            disabled={busy || !!draft}
            onClick={() => {
              set(demo);
              customize(false);
              highlight("All tables");
              select("1");
              warn("");
              note("");
              search("");
            }}
          >
            <RotateCcw />
            Reset demo
          </button>
          <button
            disabled={busy || !!draft}
            onClick={() =>
              document.querySelector<HTMLInputElement>("#csv")?.click()
            }
          >
            <Upload />
            Import CSV
          </button>
          <input
            hidden
            id="csv"
            type="file"
            accept=".csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) load(f);
              e.target.value = "";
            }}
          />
          <button className="primary" onClick={download}>
            <Download />
            Export {draft ? "preview" : "plan"}
          </button>
        </div>
      </header>
      <main>
        <section className="title">
          <div>
            <small>WINTER WEDDING  /  SEATING STUDIO</small>
            <h1>{!custom ? "Aarav & Mira" : "Wedding seating"}</h1>
          </div>
          <div className="actions">
            <button disabled={busy || !!draft} onClick={() => solve(guests)}>
              <Sparkles />
              Re-optimize
            </button>
            <button
              className="primary"
              disabled={busy || !!draft}
              onClick={() => {
                warn("");
                manage({});
              }}
            >
              <Users />
              Manage guests
            </button>
          </div>
        </section>
        <div className="stats">
          {[
            [<Users />, "Guests seated", seated.length],
            [<Armchair />, "Open seats", 400 - seated.length],
            [
              <Flame />,
              "Warm requests met",
              warm.filter((g) =>
                tables.some((t) => t.id === a[g.id] && t.zone === "Warm"),
              ).length +
                " / " +
                warm.length,
            ],
            [
              <Accessibility />,
              "Accessible seats used",
              seated.filter((g) => g.access).length + " / 20",
            ],
          ].map(([icon, label, value]) => (
            <article key={String(label)}>
              {icon}
              <div>
                {label}
                <strong>{value}</strong>
              </div>
            </article>
          ))}
        </div>
        {manager && (
          <Guests
            guests={guests}
            chart={a}
            initial={manager.guest}
            busy={busy}
            error={error}
            clear={() => warn("")}
            close={() => {
              manage(undefined);
              warn("");
            }}
            save={(change) => solve(guests, false, change)}
          />
        )}
        {!manager && error && <p role="alert">{error}</p>}
        {busy ? (
          <p>Finding a seating plan…</p>
        ) : draft ? (
          <div className="banner">
            <div>
              <b>
                {summary} · {moves.length} existing guests moved
              </b>{" "}
              · {info}
              <div>
                {changed.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => {
                      select(a[g.id]);
                      search("");
                    }}
                  >
                    {g.name} {old[g.id] || "New"} → {a[g.id]}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => {
                preview(undefined);
                note("");
              }}
            >
              Discard
            </button>
            <button
              className="primary"
              onClick={() => {
                set(draft);
                preview(undefined);
              }}
            >
              Accept
            </button>
          </div>
        ) : pending.length ? (
          <div className="banner">
            <Users />
            <div>
              <b>{pending.length} pending RSVPs</b> ·{" "}
              {pending
                .slice(0, 4)
                .map((g) => g.name)
                .join(", ")}
              {pending.length > 4 ? "…" : ""}
            </div>
            <button
              className="primary"
              onClick={() =>
                solve(guests.map((g) => ({ ...g, confirmed: true })))
              }
            >
              Confirm all & preview →
            </button>
          </div>
        ) : (
          <p>All RSVPs confirmed · {info}</p>
        )}
        <div className="layout">
          <section className="panel">
            <div className="row">
              <h2>Venue plan</h2>
              <div className="legend">
                <span>● Warm</span> ● Indoor <em>● Draught</em>
              </div>
            </div>
            <div className="filters">
              {["All tables", "Open seats", "Accessible", "Warm"].map((f) => (
                <button
                  key={f}
                  aria-pressed={view === f}
                  onClick={() => highlight(f)}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="hall">
              <div className="stage">✧　 WEDDING STAGE　 ✧</div>
              <div className="grid">
                {tables.map((t) => {
                  const count = seated.filter((g) => a[g.id] === t.id).length;
                  const match =
                    (view === "All tables" ||
                      (view === "Open seats" && count < t.capacity) ||
                      (view === "Accessible" && t.slots > 0) ||
                      view === t.zone) &&
                    (!query.trim() || hits.some((g) => a[g.id] === t.id));
                  return (
                    <button
                      title={
                        "Table " +
                        t.id +
                        " · " +
                        count +
                        "/" +
                        t.capacity +
                        " · " +
                        t.zone +
                        " · " +
                        t.slots +
                        " accessible"
                      }
                      key={t.id}
                      aria-label={
                        "Table " + t.id + ", " + count + " guests, " + t.zone
                      }
                      aria-pressed={table === t.id}
                      className={
                        t.zone +
                        (match ? "" : " dim") +
                        (changed.some(
                          (g) => a[g.id] === t.id || old[g.id] === t.id,
                        )
                          ? " changed"
                          : "")
                      }
                      onClick={() => {
                        select(t.id);
                        search("");
                      }}
                    >
                      <svg viewBox="0 0 80 80">
                        {Array.from({ length: 10 }, (_, i) => (
                          <circle
                            key={i}
                            cx={40 + 33 * Math.cos((i * Math.PI) / 5)}
                            cy={40 + 33 * Math.sin((i * Math.PI) / 5)}
                            r="4"
                            fill={i < count ? "currentColor" : "white"}
                            stroke="currentColor"
                          />
                        ))}
                        <circle cx="40" cy="40" r="25" className="top" />
                        <text x="40" y="45" textAnchor="middle">
                          {num(t.id)}
                        </text>
                      </svg>
                      {!!t.slots && <Accessibility />}
                    </button>
                  );
                })}
              </div>
              <small>↑　 MAIN ENTRANCE　 ↑</small>
            </div>
          </section>
          <aside className="panel">
            <div className="search">
              <Search />
              <input
                placeholder="Find a guest"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <div className="row">
              <h2>{query ? "Matches" : "Table " + num(table)}</h2>
              <b>{query ? hits.length : here.length + " / 10"}</b>
            </div>
            {!query && (
              <div className="muted">
                {selected.zone} zone · {here.filter((g) => g.access).length}/
                {selected.slots} accessible seats used
              </div>
            )}
            {hits.map((g) => (
              <button
                className="person"
                key={g.id}
                disabled={!query && (busy || !!draft)}
                onClick={() => {
                  if (query) {
                    select(a[g.id]);
                    search("");
                    highlight("All tables");
                  } else {
                    warn("");
                    manage({ guest: g });
                  }
                }}
              >
                <i>
                  {g.name
                    .split(" ")
                    .map((s) => s[0])
                    .slice(0, 2)}
                </i>
                {g.name}
                {g.access && <Accessibility />}
                {g.warm && <Flame />}
                {query && " · " + a[g.id]}
              </button>
            ))}
            {!hits.length && <p>No guests found</p>}
          </aside>
        </div>
        <footer>
          Fictional data only · Session only · Export before reloading　{" "}
          <a href="/template.csv" download>
            CSV template
          </a>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Studio />);
