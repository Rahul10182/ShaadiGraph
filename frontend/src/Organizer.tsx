/** @jsxImportSource ./locale */
import { Setup } from "./Setup";
import { queue, dequeue, drafts, sync as syncPending } from "./Offline";
import { Agenda } from "./Tools";
import { publish } from "./Portal";
import { cloud, request, getEvents } from "./Cloud";
import { useEffect, useState, type ComponentType } from "react";
import {
  Flower,
  Plus,
  Search,
  CalendarDays,
  MapPin,
  ArrowRight,
  Archive,
  PenLine,
  Users,
  CalendarHeart,
  HardDrive,
  Sparkles,
  ChevronLeft,
} from "lucide-react";
import type { Plan } from "./Venue";
import "./organizer.css";
export type Wedding = {
  id: string;
  name: string;
  venue: string;
  date: string;
  archived: boolean;
  plan: Plan;
  custom: boolean;
  revision: string;
};
export type StudioProps = {
  event: Wedding;
  back: () => void;
  save: (p: Plan, custom: boolean) => void;
  saved: string;
  assistant: boolean;
};
const prefix = "shaadigraph:event:v1:";
function read() {
  const events: Wedding[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const item: Wedding = JSON.parse(window.localStorage.getItem(key)!);
    if (
      !item?.plan?.tables?.length ||
      !Array.isArray(item.plan.guests) ||
      !item.plan.previousAssignments ||
      key !== prefix + item.id
    )
      throw Error();
    events.push(item);
  }
  return events.sort(
    (a, b) =>
      (a.date || "9999").localeCompare(b.date || "9999") ||
      a.name.localeCompare(b.name),
  );
}
const format = (date: string) =>
  date
    ? new Date(date + "T12:00").toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Date to be decided";
export function stats(plan: Plan) {
  const count = plan.guests.filter((g) => g.confirmed).length,
    capacity = plan.tables.reduce((n, t) => n + t.capacity, 0),
    pending = plan.guests.length - count;
  const cold = plan.guests.filter(
    (g) =>
      g.confirmed &&
      g.warm &&
      !plan.tables.some(
        (t) => t.id === plan.previousAssignments[g.id] && t.zone === "Warm",
      ),
  ).length;
  return {
    count,
    capacity,
    pending,
    cold,
    task: !plan.guests.length
      ? "Add or import guests"
      : count + pending > capacity
        ? "Check capacity before confirming"
        : pending
          ? "Review " + pending + " pending RSVPs"
          : cold
            ? "Review " + cold + " warmth requests"
            : "Review the plan and print",
  };
}
export function Organizer({
  demo,
  choose,
  Studio,
}: {
  demo: Plan;
  choose?: (m: import("./Modes").Mode) => void;
  Studio: ComponentType<StudioProps>;
}) {
  const sample: Wedding = {
    id: "demo",
    name: "Aarav & Mira",
    venue: "Sample wedding",
    date: "",
    plan: demo,
    custom: false,
    revision: "",
    archived: false,
  };
  const [events, list] = useState<Wedding[]>([]),
    [active, open] = useState<Wedding>(),
    [assistant, ask] = useState(false),
    [editing, edit] = useState<Wedding | null>(),
    [archived, archive] = useState(false),
    [search, filter] = useState(""),
    [error, warn] = useState("");
  const [saving, persisting] = useState(false);
  const [loading, fetching] = useState(cloud);
  async function reload() {
    if (cloud) {
      fetching(true);
      try {
        const edits = drafts()
          .filter((e) => e.save)
          .map((e) => e.w);
        const remote =
          window.navigator.onLine === false ? [] : await getEvents();
        list([
          ...edits,
          ...remote.filter((e) => !edits.some((x) => x.id === e.id)),
        ]);
        warn("");
      } catch (e) {
        warn(e instanceof Error ? e.message : "Cloud unavailable.");
      } finally {
        fetching(false);
      }
      return;
    }
    try {
      list(read());
      if (!active) warn("");
    } catch {
      warn(
        "Could not read wedding data. Check browser storage. The demo is still available.",
      );
    }
  }
  useEffect(() => {
    reload();
    if (cloud) return;
    const sync = () => {
      try {
        list(read());
      } catch {
        warn("Storage unavailable.");
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    const saved = (e: Event) => {
      const wedding = (e as CustomEvent<Wedding>).detail;
      list((old) => [...old.filter((x) => x.id !== wedding.id), wedding]);
      open((old) => (old?.id === wedding.id ? wedding : old));
      warn("");
    };
    const replay = () =>
      syncPending().catch((e) => warn("Sync pending. " + String(e)));
    window.addEventListener("wedding-synced", saved);
    window.addEventListener("online", replay);
    replay();
    return () => {
      window.removeEventListener("online", replay);
      window.removeEventListener("wedding-synced", saved);
    };
  }, []);
  function enter(e: Wedding, ai = false) {
    ask(ai);
    open(e);
    document.documentElement.scrollTop = 0;
  }
  async function write(e: Wedding) {
    const result = await storeEvent(e);
    if (
      result &&
      (!cloud || window.navigator.onLine !== false) &&
      (cloud || window.localStorage.getItem("published:" + result.id))
    ) {
      try {
        await publish(result, true);
        dequeue(result);
      } catch {
        queue(result, false);
        warn("Saved. Refresh invitations to sync guest changes.");
      }
    }
    return result;
  }
  async function storeEvent(e: Wedding) {
    if (cloud) {
      persisting(true);
      try {
        if (window.navigator.onLine === false) {
          queue(e, true);
          warn("Offline. Changes queued for sync.");
          return e;
        }
        const result = await request("save", { event: e });
        dequeue(e);
        const updated = { ...e, revision: result.revision };
        list((old) => [...old.filter((x) => x.id !== e.id), updated]);
        warn("");
        return updated;
      } catch (e) {
        warn(
          e instanceof Error
            ? "Not saved. " + e.message
            : "Not saved. Please retry.",
        );
      } finally {
        persisting(false);
      }
      return;
    }
    const key = prefix + e.id;
    try {
      const current = JSON.parse(window.localStorage.getItem(key) ?? "null");
      if ((current?.revision ?? "") !== e.revision) {
        warn(
          "This wedding changed in another tab. Export any edits and reload before continuing.",
        );
        return;
      }
      const updated = { ...e, revision: window.crypto.randomUUID() };
      window.localStorage.setItem(key, JSON.stringify(updated));
      list((old) => [...old.filter((x) => x.id !== e.id), updated]);
      warn("");
      return updated;
    } catch {
      warn(
        "Could not save. Check browser storage space. Export your guest list and seating plan before leaving.",
      );
    }
  }
  if (active)
    return (
      <div inert={saving} aria-busy={saving}>
        <Studio
          key={active.id}
          event={active}
          assistant={assistant}
          saved={
            active.id === "demo"
              ? "Practice mode · changes reset on exit"
              : saving
                ? "Saving…"
                : error || (cloud ? "Saved to cloud" : "Saved in this browser")
          }
          save={async (p, custom) => {
            if (active.id !== "demo") {
              const next = await write({ ...active, plan: p, custom });
              if (next) open(next);
            }
          }}
          back={() => {
            if (
              error &&
              active.id !== "demo" &&
              !window.confirm(
                "Unsaved changes may be lost. Leave this wedding?",
              )
            )
              return;
            open(undefined);
            reload();
            document.documentElement.scrollTop = 0;
          }}
        />
      </div>
    );
  const live = events.filter((e) => !e.archived);
  const visible = events.filter(
    (e) =>
      e.archived === archived &&
      [e.name, e.venue, e.date]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const totals = live.map((e) => stats(e.plan));
  return (
    <div className="organizer" inert={saving}>
      <header>
        <h2>
          <Flower /> ShaadiGraph
        </h2>
        <span>
          <HardDrive size={16} /> {cloud ? "Cloud weddings" : "This browser"}
        </span>
        {cloud && (
          <button disabled={loading} onClick={reload}>
            Refresh
          </button>
        )}
        {choose && <button onClick={() => choose("home")}>Switch mode</button>}
        <button onClick={() => (choose ? choose("demo") : enter(sample))}>
          {choose ? "Hackathon demo" : "Explore demo"} <ArrowRight />
        </button>
      </header>
      <main>
        <section className="welcome">
          <div>
            <small>
              {choose ? "PROFESSIONAL ORGANIZER" : "ORGANIZER DASHBOARD"}
            </small>
            <h1>My weddings</h1>
            <p>
              Keep guest lists, RSVPs and seating plans together for each
              celebration.
            </p>
            <button className="primary" onClick={() => edit(null)}>
              <Plus /> New wedding
            </button>
          </div>
          <div className="petals" aria-hidden="true">
            {Array.from({ length: 16 }, (_, i) => (
              <i key={i} style={{ transform: "rotate(" + i * 22.5 + "deg)" }} />
            ))}
          </div>
        </section>
        <Agenda events={live} enter={enter} />
        <div className="counts">
          {(
            [
              [CalendarHeart, "Active weddings", live.length],
              [
                Users,
                "Confirmed guests",
                totals.reduce((n, s) => n + s.count, 0),
              ],
              [
                CalendarDays,
                "Waiting for RSVP",
                totals.reduce((n, s) => n + s.pending, 0),
              ],
            ] as const
          ).map(([Icon, text, value]) => (
            <article key={text}>
              <Icon />
              <div>
                {text}
                <strong>{value}</strong>
              </div>
            </article>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        {loading && <p role="status">Loading weddings…</p>}
        {cloud && (
          <label className="transfer">
            Import a local wedding backup
            <input
              type="file"
              accept=".json"
              onChange={async (ev) => {
                const file = ev.target.files?.[0];
                ev.target.value = "";
                if (!file) return;
                try {
                  if (file.size > 310000) throw Error();
                  const copy = JSON.parse(await file.text());
                  if (!copy.plan || !copy.name) throw Error();
                  if (
                    window.confirm(
                      "Copy " +
                        copy.name +
                        " and its guests to your signed-in account?",
                    )
                  ) {
                    const next = await write({
                      ...copy,
                      id: window.crypto.randomUUID(),
                      revision: "",
                      archived: false,
                    });
                    if (next) {
                      archive(false);
                      filter("");
                      reload();
                    }
                  }
                } catch {
                  warn("Choose a valid ShaadiGraph backup under 310 KB.");
                }
              }}
            />
          </label>
        )}
        <div className="directory">
          <div className="actions">
            {["Active", "Archived"].map((name, i) => (
              <button
                key={name}
                aria-pressed={Boolean(i) === archived}
                onClick={() => archive(!!i)}
              >
                {name}
              </button>
            ))}
          </div>
          <label className="search">
            <Search />
            <input
              type="search"
              placeholder="Find a wedding or venue"
              aria-label="Find a wedding or venue"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
          </label>
        </div>
        <div className="weddings">
          {visible.map((e) => {
            const s = stats(e.plan);
            return (
              <section key={e.id}>
                <div className="eventDate">
                  <CalendarDays />
                  {format(e.date)}
                  <button aria-label={"Edit " + e.name} onClick={() => edit(e)}>
                    <PenLine /> Edit
                  </button>
                </div>
                <h2>{e.name}</h2>
                <p>
                  <MapPin />
                  {e.venue || "Venue to be decided"}
                </p>
                <progress
                  value={s.count}
                  max={s.capacity || 1}
                  aria-label="Seats filled"
                />
                <p>
                  {s.count} of {s.capacity} seats filled · {s.pending} pending
                </p>
                <b>{s.task}</b>
                <div className="actions">
                  {!archived && (
                    <>
                      <button className="primary" onClick={() => enter(e)}>
                        Open wedding <ArrowRight />
                      </button>
                      <button onClick={() => enter(e, true)}>
                        <Sparkles />
                        Ask AI
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => {
                      const link = document.createElement("a");
                      link.href = URL.createObjectURL(
                        new Blob([JSON.stringify(e)], {
                          type: "application/json",
                        }),
                      );
                      link.download = "wedding-" + e.id + ".json";
                      link.click();
                      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
                    }}
                  >
                    Backup
                  </button>
                  <button
                    onClick={async () => {
                      if (await write({ ...e, archived: !archived })) {
                        archive(!archived);
                        reload();
                      }
                    }}
                  >
                    <Archive />
                    {archived ? "Restore" : "Archive"}
                  </button>
                </div>
              </section>
            );
          })}
        </div>
        {!visible.length && (
          <section className="emptyEvents">
            <Flower />
            <h2>
              {search
                ? "No matches"
                : archived
                  ? "No archived weddings"
                  : "Plan your first wedding"}
            </h2>
            <p>
              {search
                ? "Try a different name or venue."
                : archived
                  ? "Archived weddings can be restored here."
                  : "Start with a date and venue, add guests, then review your seating chart."}
            </p>
            {search ? (
              <button onClick={() => filter("")}>Clear search</button>
            ) : (
              !archived && (
                <button
                  onClick={() => (choose ? choose("demo") : enter(sample))}
                >
                  Try a sample with 400 invitations <ArrowRight />
                </button>
              )
            )}
          </section>
        )}
        <footer>
          {cloud
            ? "Accepted edits sync to this account. Refresh to see changes from other devices."
            : "Data stays in this browser. Use Backup to transfer a wedding to your cloud account."}{" "}
          Backup files contain guest details. Keep them private.
        </footer>
      </main>
      {editing === null && (
        <Setup
          error={error}
          cancel={() => edit(undefined)}
          create={async (w) => {
            const e = await write(w);
            if (e) {
              edit(undefined);
              filter("");
              archive(false);
              enter(e);
            }
          }}
        />
      )}
      {editing && (
        <dialog
          ref={(node) => {
            if (node && !node.open) node.showModal();
          }}
          onCancel={() => edit(undefined)}
        >
          <form
            onSubmit={async (ev) => {
              ev.preventDefault();
              const data = new FormData(ev.currentTarget),
                str = (k: string) => String(data.get(k) ?? "").trim();
              if (!str("name")) return;
              const e = await write({
                ...editing,
                name: str("name"),
                venue: str("venue"),
                date: str("date"),
              });
              if (e) {
                edit(undefined);
                filter("");
                archive(e.archived);
                reload();
                if (!editing) enter(e);
              }
            }}
          >
            <h2>{editing ? "Wedding details" : "New wedding"}</h2>
            <label>
              Wedding name
              <input
                required
                pattern=".*\S.*"
                autoFocus
                name="name"
                maxLength={90}
                placeholder="Priya & Arjun"
                defaultValue={editing?.name}
              />
            </label>
            <label>
              Date (optional)
              <input type="date" name="date" defaultValue={editing?.date} />
            </label>
            <label>
              Venue (optional)
              <input
                name="venue"
                maxLength={100}
                placeholder="Venue or city"
                defaultValue={editing?.venue}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <div className="actions">
              <button type="button" onClick={() => edit(undefined)}>
                <ChevronLeft /> Cancel
              </button>
              <button className="primary">
                {editing ? "Save details" : "Create wedding"}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </div>
  );
}
