/** @jsxImportSource ./locale */
import { useState } from "react";
import { ArrowRight, Check, FileDown, Users } from "lucide-react";
import type { Guest } from "./Guests";
import Papa from "papaparse";

export function saveCSV(csv: string, filename: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Invitations({
  pending,
  confirm,
}: {
  pending: Guest[];
  confirm: (ids: string[]) => void;
}) {
  const [open, toggle] = useState(false);
  const [selected, pick] = useState<string[]>([]);
  const [term, filter] = useState("");
  const shown = pending.filter((g) =>
    [g.name, g.family, g.group, g.id].some((s) =>
      s.toLowerCase().includes(term.trim().toLowerCase()),
    ),
  );
  const groups = new Map<string, Guest[]>();
  for (const g of shown) {
    const key = g.group
      ? "Group " + g.group
      : g.family
        ? "Family " + g.family
        : "Individual invitations";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(g);
  }
  function change(ids: string[], checked: boolean) {
    pick(
      checked
        ? [...new Set([...selected, ...ids])]
        : selected.filter((id) => !ids.includes(id)),
    );
  }
  return (
    <section className="invites">
      <div className="banner">
        <Users />
        <div>
          <b>
            {pending.length} pending RSVP{pending.length === 1 ? "" : "s"}
          </b>
          <div>
            {pending
              .slice(0, 4)
              .map((g) => g.name)
              .join(", ")}
            {pending.length > 4 ? "…" : ""}
          </div>
        </div>
        <button aria-expanded={open} onClick={() => toggle(!open)}>
          {open ? "Close list" : "Choose guests"}
        </button>
        <button
          className="primary"
          onClick={() => confirm(pending.map((g) => g.id))}
        >
          Confirm all & preview →
        </button>
      </div>
      {open && (
        <div className="picker">
          <div className="row">
            <input
              aria-label="Search pending invitations"
              placeholder="Search by name, ID or family"
              value={term}
              onChange={(e) => filter(e.target.value)}
            />
            <button onClick={() => pick([])}>Clear</button>
          </div>
          <div className="choices">
            {[...groups].map(([key, list]) => (
              <section key={key}>
                <label>
                  <input
                    type="checkbox"
                    checked={list.every((g) => selected.includes(g.id))}
                    onChange={(e) =>
                      change(
                        list.map((g) => g.id),
                        e.target.checked,
                      )
                    }
                  />
                  {key} · {list.length} shown
                </label>
                {list.map((g) => (
                  <label key={g.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(g.id)}
                      onChange={(e) => change([g.id], e.target.checked)}
                    />
                    {g.name} <span>#{g.id}</span>
                  </label>
                ))}
              </section>
            ))}
            {!shown.length && "No matching invitations."}
          </div>
          <div className="row">
            <span>{selected.length} selected</span>
            <button
              className="primary"
              disabled={!selected.length}
              onClick={() => confirm(selected)}
            >
              Preview selected <ArrowRight />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
type Chart = Record<string, string>;
export function differences(
  before: Chart,
  after: Chart,
  guests: Guest[],
  next: Guest[],
) {
  const names = new Map([...guests, ...next].map((g) => [g.id, g.name]));
  const rows = [...names].flatMap(([id, name]) => {
    const from = Object.hasOwn(before, id) ? before[id] : "";
    const to = Object.hasOwn(after, id) ? after[id] : "";
    return from === to ? [] : [{ id, name, from, to }];
  });
  return rows;
}

export function Review({
  compact = false,
  affectedCount,
  rows,
  summary,
  info,
  before,
  show,
  jump,
  accept,
  discard,
  previous,
  total,
}: {
  compact?: boolean;
  affectedCount: number;
  rows: ReturnType<typeof differences>;
  summary: string;
  info: string;
  before: boolean;
  show: (b: boolean) => void;
  jump: (id: string) => void;
  accept: () => void;
  discard: () => void;
  previous: number;
  total: number;
}) {
  const [details, open] = useState(false);
  const moves = rows.filter((r) => r.from && r.to).length;

  const [filter, setFilter] = useState("All");
  const shown = rows.filter(
    (r) =>
      filter === "All" ||
      (filter === "Moved"
        ? r.from && r.to
        : filter === "Joining"
          ? !r.from
          : !r.to),
  );
  return (
    <section className="review" aria-label="Review seating changes">
      <div className="row">
        <div>
          <small>{summary}</small>
          <h2>
            {previous} → {total} seated
          </h2>
          <span>
            {moves} existing {moves === 1 ? "guest" : "guests"} moved ·{" "}
            {affectedCount} {affectedCount === 1 ? "table" : "tables"} affected
            · {info}
          </span>
        </div>
        <div className="actions">
          <button onClick={discard}>Discard</button>
          <button className="primary" onClick={accept}>
            <Check />
            Accept
          </button>
        </div>
      </div>
      {compact && !!rows.length && (
        <button
          className="changeToggle"
          aria-expanded={details}
          onClick={() => open(!details)}
        >
          {details ? "Hide guest changes" : "Show guest changes"} ({rows.length}
          )
        </button>
      )}
      {!!rows.length && (
        <div hidden={compact && !details}>
          <>
            <div className="row">
              <div className="filters">
                {["All", "Moved", "Joining", "Leaving"].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    aria-pressed={filter === f}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <button
                onClick={() =>
                  saveCSV(
                    Papa.unparse(rows, { escapeFormulae: true }),
                    "table-changes.csv",
                  )
                }
              >
                <FileDown />
                Changes CSV
              </button>
            </div>
            <div className="diffList">
              {shown.map((r) => (
                <button
                  key={r.id}
                  onClick={() =>
                    jump((before ? r.from : r.to) || r.to || r.from)
                  }
                >
                  <span>
                    {r.name} <small>#{r.id}</small>
                  </span>
                  <span>
                    {r.from ? "T" + r.from : "New"} <ArrowRight />{" "}
                    {r.to ? "T" + r.to : "Out"}
                  </span>
                </button>
              ))}
              {!shown.length && <span>No guests in this category.</span>}
            </div>
          </>
        </div>
      )}
      <div className="compare">
        <b>Compare floor plans</b>
        <div className="filters">
          <button aria-pressed={before} onClick={() => show(true)}>
            Before
          </button>
          <button aria-pressed={!before} onClick={() => show(false)}>
            After
          </button>
        </div>
      </div>
    </section>
  );
}
