/** @jsxImportSource ./locale */
import { useEffect, useState, useRef } from "react";
import {
  X,
  Plus,
  Search,
  Trash2,
  ChevronRight,
  Accessibility,
  Flame,
} from "lucide-react";
export type Guest = {
  id: string;
  name: string;
  confirmed: boolean;
  group: string;
  family: string;
  access: boolean;
  warm: boolean;
  priority?: "normal" | "high" | "required";
  avoidDraft?: boolean;
  avoid: string[];
};
export type Change = {
  action: "add" | "update" | "remove";
  id: string;
  guest: Guest;
};
type Props = {
  resolutions?: React.ReactNode;
  guests: Guest[];
  chart: Record<string, string>;
  initial?: Guest;
  busy: boolean;
  error: string;
  close: () => void;
  save: (change: Change) => void;
  clear: () => void;
};
export function Guests({
  resolutions,
  guests,
  chart,
  initial,
  busy,
  error,
  close,
  save,
  clear,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, search] = useState(""),
    [filter, setFilter] = useState("All");
  const [guest, edit] = useState(initial);
  const [avoid, setAvoid] = useState(initial?.avoid.join(", ") || "");
  const [remove, confirmRemove] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function start(g?: Guest) {
    clear();
    confirmRemove(false);
    edit(g);
    setAvoid(g?.avoid.join(", ") || "");
  }
  const existing = guests.some((g) => g.id === guest?.id);
  const list = guests.filter(
    (g) =>
      (filter === "All" ||
        (filter === "Pending" && !g.confirmed) ||
        (filter === "Confirmed" && g.confirmed) ||
        (filter === "Accessible" && g.access) ||
        (filter === "Warm" && g.warm)) &&
      [g.id, g.name, g.family].some((v) =>
        v.toLowerCase().includes(text.trim().toLowerCase()),
      ),
  );
  function add() {
    const ids = new Set(guests.map((g) => g.id));
    let n = guests.length + 1;
    while (ids.has(String(n))) n++;
    start({
      id: String(n),
      name: "",
      family: "",
      group: "",
      avoid: [],
      confirmed: true,
      access: false,
      warm: false,
    });
  }
  return (
    <dialog
      aria-labelledby="guest-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="row">
        <h2 id="guest-title">
          {guest ? (existing ? "Edit guest" : "Add guest") : "Guest list"}
        </h2>
        <button aria-label="Close" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      {guest ? (
        <form
          onChange={clear}
          onSubmit={(e) => {
            e.preventDefault();
            save({
              action: remove ? "remove" : existing ? "update" : "add",
              id: guest.id,
              guest: {
                ...guest,
                name: guest.name.trim(),
                group: guest.group.trim(),
                family: guest.family.trim(),
                avoid: avoid
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              },
            });
          }}
        >
          <fieldset disabled={busy}>
            <div className="row">
              <small>GUEST #{guest.id}</small>
              <button type="button" onClick={() => start()}>
                Back to list
              </button>
            </div>
            {remove ? (
              <p>
                Remove {guest.name} and their seating exclusions? Review the new
                plan before accepting.
              </p>
            ) : (
              <>
                <label>
                  Full name
                  <input
                    value={guest.name}
                    maxLength={128}
                    required
                    pattern=".*\S.*"
                    onChange={(e) => edit({ ...guest, name: e.target.value })}
                  />
                </label>
                <div className="pair">
                  <label>
                    Family ID · prefer together
                    <input
                      value={guest.family}
                      maxLength={128}
                      onChange={(e) =>
                        edit({ ...guest, family: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Group ID · must sit together
                    <input
                      value={guest.group}
                      maxLength={128}
                      onChange={(e) =>
                        edit({ ...guest, group: e.target.value })
                      }
                    />
                  </label>
                </div>
                <label>
                  Seat apart from guest IDs
                  <input
                    placeholder="e.g. 12, 35"
                    value={avoid}
                    onChange={(e) => setAvoid(e.target.value)}
                  />
                </label>
                <p className="muted">
                  {guests
                    .filter(
                      (g) =>
                        avoid
                          .split(",")
                          .map((i) => i.trim())
                          .includes(g.id) || g.avoid.includes(guest.id),
                    )
                    .map((g) => g.name + " (#" + g.id + ")")
                    .join(", ")}
                </p>
                <label>
                  Winter warmth
                  <select
                    value={guest.warm ? (guest.priority ?? "normal") : "none"}
                    onChange={(e) => {
                      const v = e.target.value;
                      edit({
                        ...guest,
                        warm: v !== "none",
                        priority:
                          v === "high" || v === "required" ? v : "normal",
                      });
                    }}
                  >
                    <option value="none">No preference</option>
                    <option value="normal">Standard</option>
                    <option value="high">High · 4× priority</option>
                    <option value="required">Required · warm zone only</option>
                  </select>
                </label>
                <p className="muted">
                  Use high priority for guests who request extra warmth,
                  including older relatives.
                </p>
                {(["confirmed", "access", "avoidDraft"] as const).map(
                  (k, i) => (
                    <label className="check" key={k}>
                      <input
                        type="checkbox"
                        checked={!!guest[k]}
                        onChange={(e) =>
                          edit({ ...guest, [k]: e.target.checked })
                        }
                      />
                      {
                        [
                          "RSVP confirmed",
                          "Requires wheelchair access",
                          "Must avoid draughts",
                        ][i]
                      }
                    </label>
                  ),
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {resolutions}
            <div className="row controls">
              {existing && (
                <button
                  type="button"
                  onClick={() => {
                    clear();
                    confirmRemove(!remove);
                  }}
                >
                  <Trash2 />
                  {remove ? "Cancel removal" : "Remove"}
                </button>
              )}
              <button className="primary">
                {busy
                  ? "Checking seats…"
                  : remove
                    ? "Preview removal"
                    : "Preview changes"}
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <>
          <div className="actions">
            <div className="search">
              <Search />
              <input
                autoFocus
                placeholder="Name, ID or family"
                value={text}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <button className="primary" onClick={add}>
              <Plus />
              Add guest
            </button>
          </div>
          <div className="row">
            <select
              aria-label="Filter guests"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {["All", "Confirmed", "Pending", "Accessible", "Warm"].map(
                (f) => (
                  <option key={f}>{f}</option>
                ),
              )}
            </select>
            <span>
              {list.length} of {guests.length} guests
            </span>
          </div>
          <div className="directory">
            {list.map((g) => (
              <button key={g.id} className="person" onClick={() => start(g)}>
                <span className="muted">#{g.id}</span>
                {g.name}
                {g.access && <Accessibility />}
                {g.warm && <Flame />}
                <span className="place">
                  {g.confirmed ? "Table " + chart[g.id] : "Pending"}
                </span>
                <ChevronRight />
              </button>
            ))}
            {!list.length && <p>No matching guests</p>}
          </div>
        </>
      )}
      <p className="muted">
        Demo only · Use fictional names. Use Saved plans to keep changes on this
        device.
      </p>
    </dialog>
  );
}
