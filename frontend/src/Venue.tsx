/** @jsxImportSource ./locale */
import { useState } from "react";
import {
  ArrowRightLeft,
  LockKeyhole,
  LockKeyholeOpen,
  SlidersHorizontal,
  Snowflake,
  Users,
  ChevronDown,
} from "lucide-react";
import type { Guest } from "./Guests";
export type Table = {
  id: string;
  capacity: number;
  slots: number;
  zone: string;
  locked?: boolean;
  position?: number;
};
export type Plan = {
  strategy?: import("./Winter").Strategy;
  guests: Guest[];
  tables: Table[];
  previousAssignments: Record<string, string>;
};
export type Proposal = {
  tables?: Table[];
  move?: { id: string; table: string };
  label: string;
  focus: string;
};

export function TableTools({
  table,
  here,
  tables,
  propose,
  lock,
}: {
  table: Table;
  here: Guest[];
  tables: Table[];
  propose: (v: Proposal) => void;
  lock: () => void;
}) {
  const [mode, choose] = useState("");
  const [settings, update] = useState(table);
  const [guest, pick] = useState(here[0]?.id ?? "");
  const [target, destination] = useState("");
  const person = here.find((g) => g.id === guest);
  const toggle = (name: string) => choose(mode === name ? "" : name);
  return (
    <div className="tableTools">
      <div className="toolButtons">
        <button
          title="Keep exactly this guest list at this table"
          onClick={lock}
        >
          {table.locked ? <LockKeyhole /> : <LockKeyholeOpen />}
          {table.locked ? "Unlock" : "Lock"}
        </button>
        <button
          disabled={table.locked}
          aria-expanded={mode === "settings"}
          onClick={() => toggle("settings")}
        >
          <SlidersHorizontal />
          Edit
        </button>
        <button
          disabled={table.locked || !here.length}
          aria-expanded={mode === "move"}
          onClick={() => toggle("move")}
        >
          <ArrowRightLeft />
          Move
        </button>
      </div>
      {table.locked ? (
        <div className="muted">
          Locked · No guests can join or leave this table.
        </div>
      ) : mode === "settings" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            propose({
              tables: tables.map((t) => (t.id === table.id ? settings : t)),
              label:
                "Table " +
                table.id +
                " · " +
                settings.zone +
                " · " +
                settings.capacity +
                " seats · " +
                settings.slots +
                " accessible",
              focus: table.id,
            });
          }}
        >
          <label>
            Winter zone
            <select
              value={settings.zone}
              onChange={(e) => update({ ...settings, zone: e.target.value })}
            >
              {["Warm", "Indoor", "Draught"].map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          <label>
            Capacity
            <select
              value={settings.capacity}
              onChange={(e) =>
                update({
                  ...settings,
                  capacity: +e.target.value,
                  slots: Math.min(settings.slots, +e.target.value),
                })
              }
            >
              {Array.from({ length: 51 }, (_, i) => (
                <option key={i} value={i}>
                  {i || "Closed"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Accessible seats
            <select
              value={settings.slots}
              onChange={(e) => update({ ...settings, slots: +e.target.value })}
            >
              {Array.from({ length: settings.capacity + 1 }, (_, i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </label>
          <button
            disabled={JSON.stringify(settings) === JSON.stringify(table)}
            className="primary"
          >
            Preview table edit
          </button>
        </form>
      ) : (
        mode === "move" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (person && target)
                propose({
                  move: { id: guest, table: target },
                  label: "Move " + person.name + " to table " + target,
                  focus: target,
                });
            }}
          >
            <label>
              Guest
              <select value={guest} onChange={(e) => pick(e.target.value)}>
                {here.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} · #{g.id}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Destination
              <select
                required
                value={target}
                onChange={(e) => destination(e.target.value)}
              >
                <option value="">Choose table</option>
                {tables
                  .filter((t) => t.id !== table.id)
                  .map((t) => (
                    <option
                      key={t.id}
                      value={t.id}
                      disabled={t.locked || !t.capacity}
                    >
                      T{t.id} · {t.zone}
                      {t.locked ? " · locked" : !t.capacity ? " · closed" : ""}
                    </option>
                  ))}
              </select>
            </label>
            <p>
              {person?.group
                ? "Mandatory group " + person.group + " moves together. "
                : ""}
              Other guests may need to swap tables.
            </p>
            <button disabled={!target} className="primary">
              Preview move
            </button>
          </form>
        )
      )}
    </div>
  );
}

export function Checks({
  plan,
  jump,
}: {
  plan: Plan;
  jump: (id: string) => void;
}) {
  const { guests, tables, previousAssignments: a } = plan;
  const families = new Map<string, Set<string>>();
  const missed = guests.filter(
    (g) =>
      g.confirmed &&
      g.warm &&
      !tables.some((t) => t.id === a[g.id] && t.zone === "Warm"),
  );
  for (const g of guests)
    if (g.confirmed && g.family) {
      const set = families.get(g.family) ?? new Set<string>();
      set.add(a[g.id]);
      families.set(g.family, set);
    }
  const split = [...families].filter(([, ids]) => ids.size > 1);
  const locks = tables.filter((t) => t.locked);
  const free = tables
    .filter((t) => !t.locked)
    .reduce(
      (n, t) =>
        n +
        t.capacity -
        guests.filter((g) => g.confirmed && a[g.id] === t.id).length,
      0,
    );
  return (
    <details className="checks">
      <summary>
        <b>Plan checks</b>
        <span>
          <Snowflake />
          {missed.length} warmth requests unmet
        </span>
        <span>
          <Users />
          {split.length} families split
        </span>
        <span>
          <LockKeyhole />
          {locks.length} locked
        </span>
        <ChevronDown />
      </summary>
      <div>
        <p>
          {free} open seats at unlocked tables. The selected strategy controls
          how preferences are ranked.
        </p>
        {!missed.length && !split.length && (
          <p>All seated guests’ warmth and family preferences are met.</p>
        )}
        {missed.map((g) => (
          <button key={g.id} onClick={() => jump(a[g.id])}>
            {g.name} · T{a[g.id]} · prefers warmth
          </button>
        ))}
        {split.map(([family, ids]) => (
          <div key={family}>
            Family {family}{" "}
            {[...ids].map((id) => (
              <button key={id} onClick={() => jump(id)}>
                Table {id}
              </button>
            ))}
          </div>
        ))}
        {locks.map((t) => (
          <button key={t.id} onClick={() => jump(t.id)}>
            Locked · T{t.id}
          </button>
        ))}
      </div>
    </details>
  );
}

export function PrintChart({ plan, title }: { plan: Plan; title: string }) {
  return (
    <section className="printChart">
      <h1>{title}</h1>
      <p>
        {Object.keys(plan.previousAssignments).length} guests · Seating
        directory
      </p>
      <div>
        {plan.tables.map((t) => {
          const list = plan.guests.filter(
            (g) => g.confirmed && plan.previousAssignments[g.id] === t.id,
          );
          return list.length ? (
            <section key={t.id}>
              <h2>Table {t.id.padStart(2, "0")}</h2>
              {list
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((g) => (
                  <div key={g.id}>
                    {g.name} · #{g.id}
                  </div>
                ))}
            </section>
          ) : null;
        })}
      </div>
    </section>
  );
}

type Saved = { name: string; date: number; custom: boolean; plan: Plan };
function readShelf(shelfKey: string): Saved[] {
  const items = JSON.parse(window.localStorage.getItem(shelfKey) ?? "[]");
  if (
    !Array.isArray(items) ||
    items.some(
      (s) =>
        typeof s.name !== "string" ||
        !Array.isArray(s.plan?.guests) ||
        !Array.isArray(s.plan.tables) ||
        !s.plan.previousAssignments,
    )
  )
    throw Error();
  return items;
}
export function Shelf({
  shelfKey,
  temporary = false,
  plan,
  custom,
  restore,
  disabled,
}: {
  plan: Plan;
  custom: boolean;
  shelfKey: string;
  temporary?: boolean;
  restore: (s: Saved) => void;
  disabled: boolean;
}) {
  const [items, setItems] = useState<Saved[]>([]);
  const [name, rename] = useState("");
  const [message, notify] = useState("");
  const [blocked, block] = useState(false);
  const [deleting, ask] = useState<number>();
  const readItems = () => (temporary ? items : readShelf(shelfKey));
  function persist(next: Saved[], notice: string) {
    try {
      if (!temporary)
        window.localStorage.setItem(shelfKey, JSON.stringify(next));
      setItems(next);
      notify(notice);
      ask(undefined);
      return true;
    } catch {
      notify("Could not save. Check your browser storage and free space.");
      return false;
    }
  }
  return (
    <details
      className="shelf"
      onToggle={(e) => {
        if (e.currentTarget.open) {
          try {
            setItems(readItems());
            block(false);
            notify("");
            ask(undefined);
          } catch {
            block(true);
            notify("Local storage is unavailable or unreadable.");
          }
        }
      }}
    >
      <summary>
        Saved plans <ChevronDown />
      </summary>
      <div>
        <p>
          {temporary
            ? "Demo versions disappear on reset or exit."
            : "Save exact seats, guests, rules and table settings in this browser. Anyone with this browser profile can reopen them. Use fictional data."}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim() || blocked || disabled) return;
            try {
              const latest = readItems();
              if (
                latest.some(
                  (s) => s.name.toLowerCase() === name.trim().toLowerCase(),
                )
              ) {
                notify("That name already exists. Use another name.");
                return;
              }
              if (
                persist(
                  [
                    { name: name.trim(), date: Date.now(), plan, custom },
                    ...latest,
                  ],
                  temporary
                    ? "Saved for this demo."
                    : "Plan saved on this device.",
                )
              )
                rename("");
            } catch {
              notify("Could not read local plans.");
            }
          }}
        >
          <input
            aria-label="Plan name"
            maxLength={60}
            required
            placeholder="Name this version"
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
          <button className="primary" disabled={disabled || blocked}>
            Save plan
          </button>
        </form>
        <p role="status">{message}</p>
        {items.map((s) => (
          <div className="savedRow" key={s.date}>
            <div>
              <b>{s.name}</b>
              <br />
              {Object.keys(s.plan.previousAssignments).length} seated ·{" "}
              {new Date(s.date).toLocaleString()}
            </div>
            {deleting === s.date ? (
              <>
                <button onClick={() => ask(undefined)}>Cancel</button>
                <button
                  onClick={() => {
                    try {
                      persist(
                        readItems().filter((item) => item.date !== s.date),
                        "Saved copy removed.",
                      );
                    } catch {
                      notify("Cannot access local storage.");
                    }
                  }}
                >
                  Confirm delete
                </button>
              </>
            ) : (
              <>
                <button
                  disabled={disabled || blocked}
                  onClick={() => {
                    restore(s);
                    notify(
                      "Restored " +
                        s.name +
                        ". Undo last change returns to your previous plan.",
                    );
                  }}
                >
                  Restore
                </button>
                <button disabled={blocked} onClick={() => ask(s.date)}>
                  Delete
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </details>
  );
}
