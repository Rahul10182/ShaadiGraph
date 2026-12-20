/** @jsxImportSource ./locale */
import { useState, useRef, useEffect } from "react";
import type { Wedding } from "./Organizer";
import type { Table } from "./Venue";
export function LayoutEditor({
  tables,
  save,
}: {
  tables: Table[];
  save: (t: Table[]) => void;
}) {
  const [selected, pick] = useState(tables[0].id);
  const [positions, set] = useState(tables.map((t, i) => t.position ?? i));
  function place(slot: number) {
    const next = [...positions],
      from = +selected - 1,
      to = next.indexOf(slot);
    if (to >= 0) next[to] = next[from];
    next[from] = slot;
    set(next);
  }
  return (
    <details className="editor">
      <summary>Design seating layout</summary>
      <p>
        Choose a table and tap a position. Occupied positions swap. Empty spaces
        can be aisles.
      </p>
      <select
        aria-label="Table to position"
        value={selected}
        onChange={(e) => pick(e.target.value)}
      >
        {tables.map((t) => (
          <option key={t.id} value={t.id}>
            Table {t.id}
          </option>
        ))}
      </select>
      <div className="slots">
        {Array.from(
          { length: Math.max(48, Math.ceil(tables.length / 8) * 8 + 8) },
          (_, i) => {
            const table = tables[positions.indexOf(i)];
            return (
              <button
                key={i}
                aria-label={
                  "Position " +
                  (i + 1) +
                  (table ? " table " + table.id : " empty")
                }
                aria-pressed={table?.id === selected}
                onClick={() => place(i)}
              >
                {table?.id || "+"}
              </button>
            );
          },
        )}
      </div>
      <div className="actions">
        <button onClick={() => set(tables.map((_, i) => i))}>
          Reset positions
        </button>
        <button
          className="primary"
          onClick={() =>
            save(tables.map((t, i) => ({ ...t, position: positions[i] })))
          }
        >
          Save layout
        </button>
      </div>
    </details>
  );
}
export function Voice({
  receive,
  disabled,
}: {
  receive: (s: string) => void;
  disabled: boolean;
}) {
  const [msg, note] = useState(""),
    [lang, language] = useState(
      document.documentElement.lang === "hi" ? "hi-IN" : "en-IN",
    );
  const mic = useRef<any>(null);
  useEffect(() => () => mic.current?.abort(), []);
  function listen() {
    const api =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!api) {
      note(
        "Voice unavailable here. Use keyboard dictation or type your command.",
      );
      return;
    }
    try {
      mic.current?.abort();
      const r = (mic.current = new api());
      r.lang = lang;
      r.onresult = (e: any) => {
        receive(e.results[0][0].transcript);
        note("Review your command and press Ask.");
      };
      r.onerror = () =>
        note("Could not hear you. Check microphone access or type instead.");
      r.onend = () =>
        note((s) => (s === "Listening…" ? "Try again or type instead." : s));
      r.start();
      note("Listening…");
    } catch {
      note("Check microphone access.");
    }
  }
  return (
    <div className="actions">
      <select
        aria-label="Speech language"
        value={lang}
        onChange={(e) => language(e.target.value)}
      >
        <option value="en-IN">English / Hinglish</option>
        <option value="hi-IN">हिन्दी</option>
      </select>
      <button disabled={disabled} onClick={listen}>
        Voice input
      </button>
      <span role="status">{msg}</span>
      <p>Dictation may use your browser’s voice service.</p>
    </div>
  );
}
function calendar(w: Wedding) {
  const safe = (s: string) =>
    s.replace(/[\\,;]/g, (c) => "\\" + c).replace(/[\r\n]+/g, " ");
  const text = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ShaadiGraph//Events//EN",
    "BEGIN:VEVENT",
    "UID:" + w.id + "@shaadigraph",
    "DTSTAMP:" +
      new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) +
      "Z",
    "DTSTART;VALUE=DATE:" + w.date.replaceAll("-", ""),
    "SUMMARY:" + safe(w.name),
    "LOCATION:" + safe(w.venue),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-P1D",
    "DESCRIPTION:Wedding tomorrow",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
  a.download = "wedding.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function Agenda({
  events,
  enter,
}: {
  events: Wedding[];
  enter: (w: Wedding) => void;
}) {
  const dated = events
    .filter((e) => e.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  const [month, show] = useState("");
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return (
    <details className="panel agenda">
      <summary>Wedding calendar & reminders</summary>
      <p>
        Add an event to your calendar to get a reminder one day before the
        wedding.
      </p>
      <input
        type="month"
        aria-label="Filter calendar"
        value={month}
        onChange={(e) => show(e.target.value)}
      />
      {!dated.length && <p>Add a wedding date to get started.</p>}
      {dated
        .filter((e) => e.date.startsWith(month))
        .map((e) => {
          const days = Math.round((Date.parse(e.date) - today) / 86400000);
          return (
            <div className="actions" key={e.id}>
              <button onClick={() => enter(e)}>{e.name}</button>
              {e.date} ·{" "}
              {days === 0
                ? "Today"
                : days === 1
                  ? "Tomorrow"
                  : days < 0
                    ? "Past"
                    : days + " days left"}
              <button onClick={() => calendar(e)}>Add to calendar</button>
            </div>
          );
        })}
    </details>
  );
}

export function CapacityEditor({
  tables,
  confirmed,
  preview,
}: {
  tables: Table[];
  confirmed: number;
  preview: (next: Table[]) => void;
}) {
  const [size, setSize] = useState("");
  const [sizes, setSizes] = useState(() =>
    tables.map((t) => String(t.capacity)),
  );
  const valid = (s: string) =>
    s !== "" && Number.isInteger(+s) && +s >= 0 && +s <= 50;
  const [zones, zone] = useState(tables.map((t) => t.zone));
  const [spaces, space] = useState(tables.map((t) => t.slots));
  const [first, start] = useState(1),
    [last, end] = useState(tables.length);
  const [kind, choose] = useState(""),
    [slotsEach, amount] = useState("");
  const inRange = (i: number) =>
    i + 1 >= first && i + 1 <= last && !tables[i].locked;
  const next = tables.map((t, i) =>
    spaces[i] === t.slots && zones[i] === t.zone && +sizes[i] === t.capacity
      ? t
      : {
          ...t,
          capacity: +sizes[i],
          zone: zones[i],
          slots: Math.min(spaces[i], +sizes[i]),
        },
  );
  const total = next.reduce((n, t) => n + t.capacity, 0);
  const slots = next.reduce((n, t) => n + t.slots, 0);
  return (
    <details className="editor panel capacities">
      <summary>
        Table capacities · {tables.length} tables ·{" "}
        {tables.reduce((n, t) => n + t.capacity, 0)} seats
      </summary>
      <p>
        Set a size for all unlocked tables or edit individual tables below. Use
        0 to close a table. Check accessible spaces separately.
      </p>
      <div className="actions">
        <label>
          Seats per table{" "}
          <input
            type="number"
            min="1"
            max="50"
            value={size}
            onChange={(e) => setSize(e.target.value)}
          />
        </label>
        <button
          disabled={!valid(size) || +size === 0}
          onClick={() =>
            setSizes(tables.map((t, i) => (t.locked ? sizes[i] : size)))
          }
        >
          Apply to unlocked tables
        </button>
        <button onClick={() => setSizes(tables.map((t) => String(t.capacity)))}>
          Reset sizes
        </button>
      </div>
      <details>
        <summary>Bulk warmth and wheelchair spaces</summary>
        <p>
          Only change spaces and heating that the venue can provide. Locked
          tables are skipped.
        </p>
        <div className="bulk">
          <label>
            From table{" "}
            <input
              type="number"
              min="1"
              max={tables.length}
              value={first || ""}
              onChange={(e) => start(+e.target.value)}
            />
          </label>
          <label>
            To table{" "}
            <input
              type="number"
              min={first}
              max={tables.length}
              value={last || ""}
              onChange={(e) => end(+e.target.value)}
            />
          </label>
          <label>
            Zone{" "}
            <select value={kind} onChange={(e) => choose(e.target.value)}>
              <option value="">Keep zones</option>
              {["Warm", "Indoor", "Draught"].map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </label>
          <label>
            Accessible seats per table{" "}
            <input
              type="number"
              min="0"
              max="50"
              placeholder="Keep"
              value={slotsEach}
              onChange={(e) => amount(e.target.value)}
            />
          </label>
          <button
            disabled={
              !Number.isInteger(first) ||
              !Number.isInteger(last) ||
              first < 1 ||
              last > tables.length ||
              last < first ||
              (!kind && !slotsEach) ||
              (!!slotsEach &&
                (!valid(slotsEach) ||
                  sizes.some((s, i) => inRange(i) && +s < +slotsEach)))
            }
            onClick={() => {
              if (kind) zone(zones.map((z, i) => (inRange(i) ? kind : z)));
              if (slotsEach)
                space(spaces.map((v, i) => (inRange(i) ? +slotsEach : v)));
            }}
          >
            Apply to range
          </button>
        </div>
      </details>
      <button
        onClick={() => {
          zone(tables.map((t) => t.zone));
          space(tables.map((t) => t.slots));
          setSizes(tables.map((t) => String(t.capacity)));
        }}
      >
        Reset venue edits
      </button>
      <div className="sizeGrid">
        {tables.map((t, i) => (
          <label key={t.id}>
            <span>
              T{t.id}
              <small>
                {zones[i]} · ♿ {next[i].slots}
              </small>
            </span>
            <input
              type="number"
              min="0"
              max="50"
              required
              disabled={t.locked}
              value={sizes[i]}
              onChange={(e) =>
                setSizes(sizes.map((s, j) => (j === i ? e.target.value : s)))
              }
            />
          </label>
        ))}
      </div>
      <p aria-live="polite">
        {sizes.every(valid) ? (
          <>
            {total} seats · {confirmed} confirmed · {slots} accessible
            {" · "}
            {next.filter((t) => t.zone === "Warm").length} warm tables
            {total < confirmed && <> · {confirmed - total} more seats needed</>}
          </>
        ) : (
          "Enter whole numbers from 0 to 50."
        )}
      </p>
      <button
        className="primary"
        disabled={
          !sizes.every(valid) ||
          total < confirmed ||
          next.every((t, i) => t === tables[i])
        }
        onClick={() => preview(next)}
      >
        Preview seating changes
      </button>
    </details>
  );
}
