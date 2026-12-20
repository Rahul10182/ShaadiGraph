/** @jsxImportSource ./locale */
import { useState, useEffect, useRef } from "react";
import { hindi } from "./locale/translate";
import QRCode from "qrcode";
import { cloud, request } from "./Cloud";
import type { Wedding } from "./Organizer";
import type { Guest } from "./Guests";
import "./events.css";
type Person = {
  name: string;
  code: string;
  table: string;
  reply: string;
  arrived: number;
};
type Role = { label: string; role: string; table: string };
type State = {
  key: string;
  role: string;
  person: Person;
  people: Record<string, Person>;
  details: { name: string; venue: string; date: string };
  roles: Record<string, Role>;
  readings: Record<string, { celsius: number; time: number }>;
};
type Payload = Record<string, unknown>;
export const endpoint = cloud
  ? import.meta.env.VITE_ORGANIZER_API.replace(/organizer$/, "invitation")
  : "/api/portal";
function owner() {
  let id = window.localStorage.getItem("sg-organizer");
  if (!id) {
    id = window.crypto.randomUUID();
    window.localStorage.setItem("sg-organizer", id);
  }
  return id;
}
export async function portal(body: Payload, id?: string) {
  if (id && cloud) return request("portal", { ...body, id });
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(id ? { ...body, owner: owner(), id } : body),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Please refresh and try again.");
  return data;
}
export function publish(w: Wedding, existingOnly = false) {
  if (cloud)
    return portal(
      { op: existingOnly ? "sync" : "publish", revision: w.revision },
      w.id,
    );
  return portal(
    {
      op: "publish",
      wedding: {
        name: w.name,
        date: w.date,
        venue: w.venue,
        archived: w.archived,
        tables: w.plan.tables.map((t) => t.id),
        guests: w.plan.guests.map((g) => ({
          id: g.id,
          name: g.name,
          table: g.confirmed ? w.plan.previousAssignments[g.id] : "",
        })),
      },
    },
    w.id,
  );
}
const url = (key: string, code = "") =>
  window.location.origin + "/#invite=" + key + (code ? "&code=" + code : "");
const QR = ({ value }: { value: string }) => {
  const [src, set] = useState("");
  useEffect(() => {
    QRCode.toDataURL(value, { width: 256, margin: 3 }).then(set);
  }, [value]);
  return (
    <img width="208" height="208" src={src || undefined} alt="Entry QR code" />
  );
};
function Scanner({ scan }: { scan: (value: string) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [camera, start] = useState(false),
    [error, warn] = useState("");
  useEffect(() => {
    if (!camera) return;
    let stopped = false,
      stream: MediaStream | undefined,
      timer = 0;
    async function run() {
      try {
        const { default: decode } = await import("jsqr");
        if (stopped) return;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = ref.current!;
        video.srcObject = stream;
        await video.play();
        const c = document.createElement("canvas"),
          ctx = c.getContext("2d", { willReadFrequently: true })!;
        function tick() {
          if (stopped) return;
          if (video.videoWidth) {
            c.width = 600;
            c.height = Math.round((600 * video.videoHeight) / video.videoWidth);
            ctx.drawImage(video, 0, 0, c.width, c.height);
            const result = decode(
              ctx.getImageData(0, 0, c.width, c.height).data,
              c.width,
              c.height,
            );
            if (result) {
              start(false);
              scan(result.data);
              return;
            }
          }
          timer = window.setTimeout(tick, 200);
        }
        tick();
      } catch {
        warn("Camera unavailable. Enter the guest code instead.");
        start(false);
      }
    }
    run();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camera]);
  return (
    <>
      <button
        onClick={() => {
          warn("");
          start(!camera);
        }}
      >
        {camera ? "Stop camera" : "Scan QR code"}
      </button>
      {camera && <video ref={ref} playsInline muted />}
      {error}
    </>
  );
}
export function GuestPage() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const key = params.get("invite") || "";
  const [code, enter] = useState(params.get("code") || ""),
    [data, set] = useState<State>(),
    [msg, note] = useState(""),
    [busy, wait] = useState(false);
  const saved = "sg-ticket:" + key + ":" + code;
  async function send(body: Payload) {
    if (!code) return;
    wait(true);
    try {
      const result = await portal({ ...body, code, key });
      if (result.role === "guest") {
        window.localStorage.setItem(saved, JSON.stringify(result));
        if (body.op === "reply")
          window.localStorage.removeItem(saved + ":queue");
      }
      set(result);
      note(body.op === "reply" ? "Your response is saved." : "");
    } catch (e) {
      if (!window.navigator.onLine && window.localStorage.getItem(saved)) {
        set(JSON.parse(window.localStorage.getItem(saved)!));
        if (body.op === "reply")
          window.localStorage.setItem(saved + ":queue", String(body.reply));
        note(
          "Offline. Your response will sync when this invitation reconnects.",
        );
      } else {
        set(undefined);
        if (
          e instanceof Error &&
          /revoked|Invitation unavailable|Already checked in/.test(e.message)
        ) {
          window.localStorage.removeItem(saved);
          window.localStorage.removeItem(saved + ":queue");
        }
        note(String(e));
      }
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    const sync = () => {
      const reply = window.localStorage.getItem(saved + ":queue");
      send(reply ? { op: "reply", reply } : { op: "open" });
    };
    if (params.get("code") === code && !data) sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [code]);
  if (data && data.role !== "guest")
    return (
      <main>
        <Desk
          state={data}
          reload={() => send({ op: "open" })}
          action={(b) => portal({ ...b, key, code })}
        />
      </main>
    );
  return (
    <main className="ticket panel">
      <small>SHAADIGRAPH</small>
      {!data ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const reply = window.localStorage.getItem(saved + ":queue");
            send(reply ? { op: "reply", reply } : { op: "open" });
          }}
        >
          <h1>Wedding invitation</h1>
          <label>
            Private guest code
            <input
              required
              value={code}
              onChange={(e) => enter(e.target.value.trim())}
            />
          </label>
          <button className="primary" disabled={busy}>
            Open invitation
          </button>
        </form>
      ) : (
        <>
          <h1>{data.details.name}</h1>
          <p>
            {data.details.date} · {data.details.venue}
          </p>
          <h2>{data.person.name}</h2>
          <p>You are invited to celebrate with us.</p>
          <div className="actions">
            {["yes", "maybe", "no"].map((r, i) => (
              <button
                key={r}
                aria-pressed={data.person.reply === r}
                disabled={busy || !!data.person.arrived}
                onClick={() => send({ op: "reply", reply: r })}
              >
                {["Attending", "Maybe", "Cannot attend"][i]}
              </button>
            ))}
          </div>
          {data.person.reply !== "no" && (
            <>
              <h2>
                {data.person.table
                  ? "Table " + data.person.table
                  : "Seat awaiting confirmation"}
              </h2>
              <QR value={url(key, code)} />
              <p>
                {data.person.arrived
                  ? "Checked in"
                  : "Show this QR code at the entrance"}
              </p>
              <code>{code}</code>
            </>
          )}
          <button disabled={busy} onClick={() => send({ op: "open" })}>
            Refresh seat
          </button>
        </>
      )}
      <p role="status">{msg}</p>
    </main>
  );
}
function Desk({
  state,
  action,
  reload,
}: {
  state: State;
  action: (b: Payload) => Promise<any>;
  reload: () => void;
}) {
  const [ticket, value] = useState(""),
    [search, filter] = useState(""),
    [msg, note] = useState("");
  const people = Object.entries(state.people);
  async function scan(text: string) {
    const p = new URLSearchParams(text.split("#")[1] || "");
    if (text.includes("#") && p.get("invite") !== state.key) {
      note("Wrong wedding.");
      return;
    }
    try {
      const r = await action({
        op: "checkin",
        ticket: p.get("code") || text.trim(),
      });
      note(
        (r.duplicate ? "Already checked in" : "Checked in") +
          " · " +
          r.name +
          " · T" +
          r.table,
      );
      value("");
      reload();
    } catch (e) {
      note(String(e));
    }
  }
  return (
    <section className="desk panel">
      <h2>{state.details.name}</h2>
      <p>
        {state.role} · {people.filter(([, g]) => g.arrived).length} checked in ·{" "}
        {people.filter(([, g]) => g.reply === "yes").length} attending
      </p>
      {state.role !== "viewer" && (
        <div className="actions">
          <Scanner scan={scan} />
          <input
            aria-label="Guest code"
            placeholder="Guest code or QR link"
            value={ticket}
            onChange={(e) => value(e.target.value)}
          />
          <button disabled={!ticket} onClick={() => scan(ticket)}>
            Check in
          </button>
        </div>
      )}
      <p role="status">{msg}</p>
      <div className="actions">
        <input
          type="search"
          placeholder="Search arrivals"
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
        <button onClick={reload}>Refresh arrivals</button>
      </div>
      <div className="roster">
        {people
          .filter(([, g]) =>
            g.name.toLowerCase().includes(search.toLowerCase()),
          )
          .map(([id, g]) => (
            <div key={id}>
              {g.name} · {g.table ? "T" + g.table : "No seat"} ·{" "}
              {g.arrived ? "Checked in" : g.reply}
              {["owner", "coordinator"].includes(state.role) && !g.arrived && (
                <select
                  aria-label={"Record RSVP " + g.name}
                  value={g.reply}
                  onChange={async (e) => {
                    try {
                      await action({
                        op: "record",
                        guest: id,
                        reply: e.target.value,
                      });
                      reload();
                    } catch (err) {
                      note(String(err));
                    }
                  }}
                >
                  <option disabled value="pending">
                    Pending
                  </option>
                  <option value="yes">Attending</option>
                  <option value="maybe">Maybe</option>
                  <option value="no">Cannot attend</option>
                </select>
              )}
            </div>
          ))}
      </div>
    </section>
  );
}
export function Events({
  event,
  apply,
  disabled,
  readings,
}: {
  readings: (r: State["readings"]) => void;
  event: Wedding;
  apply: (guests: Guest[]) => void;
  disabled: boolean;
}) {
  const [data, set] = useState<State>(),
    [msg, note] = useState(""),
    [tab, choose] = useState(0),
    [guest, pick] = useState(""),
    [role, assign] = useState("viewer"),
    [label, name] = useState(""),
    [table, seat] = useState("1");
  const action = (body: Payload) => portal(body, event.id);
  async function run(body?: Payload) {
    try {
      const result = await (body ? action(body) : publish(event));
      set(result);
      readings(result.readings);
      note("");
      if (!body) window.localStorage.setItem("published:" + event.id, "yes");
    } catch (e) {
      note(String(e));
    }
  }
  useEffect(() => {
    if (cloud) {
      action({ op: "status" })
        .then((r) => {
          if (r.published) run({ op: "open" });
        })
        .catch(() => note("Unable to refresh invitations."));
      return;
    }
    if (!window.localStorage.getItem("published:" + event.id)) return;
    run({ op: "open" });
  }, [event.revision]);
  useEffect(() => {
    if (!data || !Object.values(data.roles).some((r) => r.role === "sensor"))
      return;
    const timer = window.setInterval(() => {
      if (!document.hidden) run({ op: "open" });
    }, 60000);
    return () => window.clearInterval(timer);
  }, [data?.key, Object.keys(data?.roles ?? {}).length]);
  const id = data?.people[guest] ? guest : Object.keys(data?.people ?? {})[0],
    g = data?.people[id];
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      note("Copied");
    } catch {
      note(text);
    }
  }
  const pending = event.plan.guests.filter((g) => {
    const r = data?.people[g.id]?.reply;
    return (r === "yes" && !g.confirmed) || (r === "no" && g.confirmed);
  });
  return (
    <details className="events panel">
      <summary>Invitations, team & check-in</summary>
      <p>
        Publish the saved guest names and seats to enable private invitations
        for 90 days. Anyone with a personal link can use it. Share carefully.
      </p>
      {!cloud && (
        <p>
          Local testing only. These links work on this computer. Use the hosted
          site for other devices.
        </p>
      )}
      <button className="primary" disabled={disabled} onClick={() => run()}>
        {data ? "Refresh wedding" : "Prepare invitations"}
      </button>
      <p role="status">{msg}</p>
      {data && (
        <>
          <div className="actions">
            {["Invitations", "Arrivals", "Team", "Sensors"].map((v, i) => (
              <button
                key={v}
                aria-pressed={tab === i}
                onClick={() => choose(i)}
              >
                {v}
              </button>
            ))}
          </div>
          {tab === 0 && (
            <>
              <p>
                One wedding link for everyone. Give each guest their own private
                code separately.
              </p>
              <button onClick={() => copy(url(data.key))}>
                Copy wedding link
              </button>
              {g ? (
                <>
                  <select
                    aria-label="Invitation recipient"
                    value={id}
                    onChange={(e) => pick(e.target.value)}
                  >
                    {Object.entries(data.people).map(([i, v]) => (
                      <option key={i} value={i}>
                        {v.name} #{i}
                      </option>
                    ))}
                  </select>
                  <section className="ticket">
                    <h2>{event.name}</h2>
                    <p>
                      {event.date} · {event.venue}
                    </p>
                    <b>{g.name}</b>
                    <QR value={url(data.key, g.code)} />
                    <code>{g.code}</code>
                    <div className="actions">
                      <button onClick={() => copy(url(data.key, g.code))}>
                        Copy private invitation
                      </button>
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href={
                          "https://wa.me/?text=" +
                          encodeURIComponent(
                            (hindi
                              ? "आपको शादी में आमंत्रित किया गया है · "
                              : "You’re invited to ") +
                              event.name +
                              " · " +
                              event.date +
                              " · " +
                              event.venue +
                              (hindi
                                ? "\nजवाब दें और अपनी सीट देखें · "
                                : "\nRSVP and find your seat · ") +
                              url(data.key, g.code),
                          )
                        }
                      >
                        Share on WhatsApp
                      </a>
                      <button onClick={() => run({ op: "rotate", guest: id })}>
                        Replace code
                      </button>
                    </div>
                  </section>
                </>
              ) : (
                <p>Add guests to create invitations.</p>
              )}
            </>
          )}
          {tab === 1 && (
            <>
              <button
                disabled={disabled || !pending.length}
                onClick={() =>
                  apply(
                    event.plan.guests.map((g) =>
                      pending.includes(g)
                        ? { ...g, confirmed: !g.confirmed }
                        : g,
                    ),
                  )
                }
              >
                Preview RSVP changes ({pending.length})
              </button>
              <Desk
                state={data}
                action={action}
                reload={() => run({ op: "open" })}
              />
            </>
          )}
          {tab >= 2 && (
            <>
              <p>
                {tab === 2
                  ? "Viewers see the roster. Reception can scan arrivals. Coordinators can also record RSVPs. Only owners can change seating."
                  : "Create a separate key per thermometer. POST JSON with the key to the endpoint shown below. Readings expire after 15 minutes."}
              </p>
              <div className="actions">
                <input
                  placeholder={tab === 2 ? "Team member" : "Sensor label"}
                  value={label}
                  onChange={(e) => name(e.target.value)}
                />
                {tab === 2 ? (
                  <select value={role} onChange={(e) => assign(e.target.value)}>
                    {["viewer", "reception", "coordinator"].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                ) : (
                  <select value={table} onChange={(e) => seat(e.target.value)}>
                    {event.plan.tables.map((t) => (
                      <option key={t.id} value={t.id}>
                        Table {t.id}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  disabled={!label.trim()}
                  onClick={() => {
                    run({
                      op: "grant",
                      label,
                      table,
                      role: tab === 2 ? role : "sensor",
                    });
                    name("");
                  }}
                >
                  Create access
                </button>
              </div>
              {Object.entries(data.roles)
                .filter(([, r]) => (r.role === "sensor") === (tab === 3))
                .map(([token, r]) => (
                  <div key={token} className="actions">
                    {r.label} · {r.role === "sensor" ? "T" + r.table : r.role}
                    <button
                      onClick={() =>
                        copy(
                          tab === 2
                            ? url(data.key, token)
                            : JSON.stringify({
                                key: data.key,
                                code: token,
                                op: "temperature",
                                celsius: 21,
                              }),
                        )
                      }
                    >
                      {tab === 2 ? "Copy team link" : "Copy sample JSON"}
                    </button>
                    <button
                      onClick={() => run({ op: "revoke", target: token })}
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              {tab === 3 && (
                <>
                  <code>{new URL(endpoint, window.location.origin).href}</code>
                  {Object.entries(data.readings).map(([id, r]) => (
                    <p key={id}>
                      T{id} · {r.celsius}°C ·{" "}
                      {new Date(r.time * 1000).toLocaleString()}{" "}
                      {Date.now() / 1000 - r.time > 900 ? "Expired" : ""}
                    </p>
                  ))}
                </>
              )}
            </>
          )}
        </>
      )}
    </details>
  );
}
