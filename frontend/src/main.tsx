/** @jsxImportSource ./locale */
import { ModePicker, DemoGuide, DemoBar, type Mode } from "./Modes";
import { guestFile } from "./guestFile";
import { bestOf, comparePlans } from "./Setup";
import { Utilities } from "./Offline";
import { Events, GuestPage } from "./Portal";
import { CapacityEditor, LayoutEditor } from "./Tools";
import { Account, cloud, CloudVersions } from "./Cloud";
import { Organizer, stats, type StudioProps } from "./Organizer";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Flower,
  Printer,
  LockKeyhole,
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
import { Invitations, Review, differences, saveCSV } from "./Review";
import {
  StrategyBar,
  temperature,
  Explanation,
  HeatControls,
  choices,
  type Strategy,
  type Fix,
} from "./Winter";
import Papa from "papaparse";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/playfair-display/600.css";
import "./style.css";
import {
  Floor,
  Insights,
  blocked,
  ComparisonList,
  type Comparison,
} from "./Insights";
import "./studio.css";
import "./ease.css";
import { Assistant } from "./Assistant";

import { Guests, type Guest, type Change } from "./Guests";
import {
  TableTools,
  Shelf,
  Checks,
  PrintChart,
  type Plan,
  type Proposal,
} from "./Venue";
const publicDemo = Boolean(import.meta.env.VITE_API_BASE) && !cloud;
const demo: Plan = await fetch("/demo.json").then((r) => r.json());
const num = (id: string) => id.padStart(2, "0");
function Studio({ event, back, save, saved, assistant }: StudioProps) {
  const [sensors, readings] = useState<
    Record<string, { time: number; celsius: number }>
  >({});
  const live = (id: string) =>
    Date.now() / 1000 - (sensors[id]?.time ?? 0) < 900
      ? sensors[id]?.celsius
      : undefined;

  const practice = event.id === "demo";
  const guided = practice && !cloud;
  const [tour, startTour] = useState(-1);
  const [testingAccess, testAccess] = useState(false);
  const [closure, testClosure] = useState("");
  const [advanced, expand] = useState(false);
  function jump(selector: string) {
    const node = document.querySelector<HTMLElement>(selector);
    if (node instanceof window.HTMLDetailsElement) node.open = true;
    node?.scrollIntoView?.({ block: "start" });
    if (node && selector !== ".eventStudio") {
      node.tabIndex = -1;
      node.focus({ preventScroll: true });
    }
  }
  const [plan, set] = useState(event.plan),
    [draft, preview] = useState<Plan>(),
    [table, select] = useState("1");
  const [busy, working] = useState(false),
    [error, setError] = useState(""),
    [query, search] = useState(""),
    [info, note] = useState("");
  const [chatSession, newChat] = useState(0);
  const [strategy, setStrategy] = useState<Strategy>(
    event.plan.strategy ?? "stable",
  );
  const [baseline, baseFrom] = useState(event.plan);
  const [drag, dragging] = useState("");
  const [auto, allow] = useState(false);
  const [notice, notify] = useState("");
  const [results, compare] = useState<Comparison[]>([]);
  const [moveLimit, limitMoves] = useState<number>();
  const [files, showFiles] = useState(false);
  useEffect(() => {
    if (draft)
      window.requestAnimationFrame?.(() => {
        if (!guided || custom) return jump(".review");
        document.querySelector(".judgeColumn")?.scrollIntoView?.({
          block: window.innerWidth > 950 ? "nearest" : "start",
        });
      });
  }, [draft]);
  const [pin, pinMove] = useState<Proposal["move"]>();
  const [history, archive] = useState<
    { plan: Plan; custom: boolean; label: string }[]
  >([]);
  function saveVersion() {
    archive((h) =>
      [
        {
          plan,
          custom,
          label:
            (custom ? "Imported" : "Demo") +
            " · " +
            Object.keys(plan.previousAssignments).length +
            " seated · " +
            plan.tables.filter((t) => t.locked).length +
            " locks · " +
            choices[plan.strategy ?? "stable"][0],
        },
        ...h,
      ].slice(0, 8),
    );
  }
  const [progress, track] = useState(0);
  async function optimize() {
    working(true);
    warn("");
    compare([]);
    try {
      const list = await comparePlans(plan, track);
      const recommended = bestOf(
        [{ strategy, plan, message: "Current" }, ...list],
        plan,
      )!;
      markImport(false);
      pinMove(undefined);
      limitMoves(undefined);
      showBefore(false);
      search("");
      explain("");
      compare(list);
      preview(recommended);
      setStrategy(recommended.strategy ?? strategy);
      describe(
        recommended === plan
          ? "Current plan scores best"
          : "Recommended seating",
      );
      note("Highest satisfaction · fewer moves break ties");
    } catch (e) {
      warn(e instanceof Error ? e.message : "Please retry.");
    } finally {
      working(false);
      track(0);
    }
  }
  async function benchmark() {
    const input = draft ?? plan;
    working(true);
    compare([]);
    warn("");
    const list: Comparison[] = [];
    try {
      for (const strategy of Object.keys(choices) as Strategy[]) {
        const response = await fetch(
          (import.meta.env.VITE_API_BASE || "") + "/api/solve",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...input,
              previousAssignments: old,
              move: draft ? pin : undefined,
              maxMoves: draft ? moveLimit : undefined,
              strategy,
            }),
          },
        );
        if (!response.ok) throw Error();
        const data = await response.json();
        list.push({
          strategy,
          message: data.assignments
            ? data.status + " · Preview"
            : data.issues.join(" "),
          plan: data.assignments
            ? { ...input, strategy, previousAssignments: data.assignments }
            : undefined,
        });
      }
      compare(list);
    } catch {
      warn(
        "Strategy comparison failed. Retry when the local solver is available.",
      );
    } finally {
      working(false);
    }
  }
  const [heat, heatMode] = useState(false);
  const [why, explain] = useState("");
  const [fixes, recommend] = useState<Fix[]>([]);
  const [importPreview, markImport] = useState(false);
  function warn(msg: string) {
    setError(msg);
    if (!msg) {
      testClosure("");
      testAccess(false);
    }
    recommend([]);
  }
  const [manager, manage] = useState<{ guest?: Guest }>();
  const [summary, describe] = useState("");
  const [view, highlight] = useState("All tables");
  const [custom, customize] = useState(event.custom);
  const title = practice && custom ? "Wedding seating" : event.name;
  const [before, showBefore] = useState(false);
  const [undo, remember] = useState<{
    plan: Plan;
    custom: boolean;
    info: string;
    baseline: Plan;
  }>();
  const [revision, bump] = useState(0);
  const [acceptedInfo, record] = useState("");
  const {
    guests,
    tables,
    previousAssignments: a,
  } = draft && !before ? draft : plan;
  const current = draft && !before ? draft : plan;
  const capacity = tables.reduce((n, t) => n + t.capacity, 0);
  const slots = tables.reduce((n, t) => n + t.slots, 0);
  const old = plan.previousAssignments;
  const resolutions =
    error && fixes.length ? (
      <section className="remedies">
        <b>Feasible alternatives</b>
        <p>
          These changes passed the solver. Review one before accepting any rule
          change.
        </p>
        {fixes.map((fix, i) => (
          <button
            type="button"
            key={i}
            onClick={() => {
              preview({
                tables: fix.tables.map((t, k) =>
                  JSON.stringify(t) === JSON.stringify(plan.tables[k])
                    ? plan.tables[k]
                    : t,
                ),
                guests: fix.guests,
                previousAssignments: fix.assignments,
                strategy: fix.strategy,
              });
              describe(
                (importPreview ? "Replace guest list · " : "") + fix.label,
              );
              note(
                choices[fix.strategy][0] +
                  " · " +
                  fix.status +
                  " · " +
                  fix.elapsedMs +
                  " ms",
              );
              manage(undefined);
              resetView();
              select(Object.values(fix.assignments)[0] ?? "1");
              setStrategy(fix.strategy);
            }}
          >
            Preview · {fix.label}
          </button>
        ))}
      </section>
    ) : null;
  const seated = guests.filter((g) => g.confirmed);
  const here = seated.filter((g) => a[g.id] === table);
  const rows = draft
    ? differences(
        importPreview ? {} : old,
        draft.previousAssignments,
        importPreview ? [] : plan.guests,
        draft.guests,
      )
    : [];
  const affected = new Set(rows.flatMap((r) => [r.from, r.to]).filter(Boolean));
  if (draft)
    draft.tables.forEach((t, i) => {
      if (t !== plan.tables[i]) affected.add(t.id);
    });
  function jumpTo(id: string) {
    select(id);
    search("");
    highlight("All tables");
    const panel = document.querySelector("aside");
    panel?.scrollTo?.(0, 0);
    panel?.scrollIntoView?.({ block: "start" });
  }
  function resetView() {
    compare([]);
    notify("");
    dragging("");
    explain("");
    bump((n) => n + 1);
    showBefore(false);
    highlight("All tables");
    search("");
    warn("");
    select("1");
  }
  function commit(next: Plan, imported = false) {
    baseFrom(imported ? { ...next, previousAssignments: {} } : plan);
    saveVersion();
    compare([]);
    notify("");
    remember({ plan, baseline, custom, info: acceptedInfo });
    set(next);
    save(next, imported || custom);
    preview(undefined);
    explain("");
    bump((n) => n + 1);
    showBefore(false);
    highlight("All tables");
    if (imported) customize(true);
  }
  const pending = guests.filter((g) => !g.confirmed);
  const warm = seated.filter((g) => g.warm);
  const coldTables = new Set(
    warm
      .map((g) => a[g.id])
      .filter((id) =>
        tables.some((t) => t.id === id && !t.locked && t.zone !== "Warm"),
      ),
  );
  const selected = tables.find((t) => t.id === table)!;
  const hits = query.trim()
    ? seated.filter((g) =>
        query.trim().startsWith("#")
          ? g.id === query.trim().slice(1)
          : [g.name, g.family, g.id].some((value) =>
              value.toLowerCase().includes(query.trim().toLowerCase()),
            ),
      )
    : here;
  async function solve(
    list: Guest[],
    fresh = false,
    change?: Change,
    proposal?: Proposal,
    selectedStrategy: Strategy = strategy,
  ) {
    if (guided && fresh) startTour(-1);
    if (fresh && tables.some((t) => t.locked)) {
      warn("Unlock the protected tables before importing a new guest list.");
      return;
    }
    compare([]);
    notify("");
    limitMoves(undefined);
    pinMove(proposal?.move);
    markImport(fresh);
    explain("");
    const venue = proposal?.tables ?? tables;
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
            strategy: selectedStrategy,
            guests: list,
            tables: venue,
            move: proposal?.move,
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
        const fix: Fix | undefined =
          auto &&
          !fresh &&
          !change &&
          data.options?.find(
            (f: Fix) =>
              f.tables.length === venue.length &&
              venue.filter((t, i) => t.locked && !f.tables[i].locked).length ===
                1 &&
              venue.every((t, i) => {
                const next = f.tables[i];
                return (
                  next.id === t.id &&
                  next.capacity === t.capacity &&
                  next.zone === t.zone &&
                  next.slots === t.slots &&
                  (!next.locked || t.locked)
                );
              }) &&
              JSON.stringify(f.guests) === JSON.stringify(list),
          );
        if (fix) {
          commit({
            strategy: selectedStrategy,
            guests: list,
            tables: fix.tables,
            previousAssignments: fix.assignments,
          });
          resetView();
          record(fix.status);
          notify(
            "Automatically applied · " +
              (proposal?.label ?? "Seating update") +
              " · " +
              fix.label +
              " · " +
              Object.entries(fix.assignments).filter(
                ([id, t]) => old[id] && old[id] !== t,
              ).length +
              " moved. Undo last change to restore.",
          );
          return;
        }
        warn(data.issues.join(" "));
        recommend(data.options ?? []);
        return;
      }
      const next: Plan = {
        strategy: selectedStrategy,
        guests: data.guests ?? list,
        tables: venue,
        previousAssignments: data.assignments,
      };
      note(
        (guided && !custom && selectedStrategy === "stable"
          ? "Move fewer guests"
          : choices[selectedStrategy][0]) +
          " · " +
          data.status +
          " · " +
          data.elapsedMs +
          " ms",
      );
      if (fresh && practice) {
        commit(next, true);
        record(data.status + " · " + data.elapsedMs + " ms");
      } else {
        preview(next);
        showBefore(false);
      }
      describe(
        (fresh
          ? "Replace guest list · " + list.length + " invitations"
          : undefined) ??
          proposal?.label ??
          (change
            ? { add: "Add ", update: "Update ", remove: "Remove " }[
                change.action
              ] +
              change.guest.name +
              (change.action === "remove"
                ? ""
                : change.guest.confirmed
                  ? " · confirmed"
                  : " · pending")
            : "Seating preview"),
      );
      manage(undefined);
      highlight("All tables");
      select(
        proposal?.focus ||
          (data.assignments[
            change?.id ??
              next.guests.find((g) => g.confirmed && !Object.hasOwn(old, g.id))
                ?.id ??
              next.guests.find(
                (g) => g.confirmed && old[g.id] !== data.assignments[g.id],
              )?.id ??
              ""
          ] ??
            "1"),
      );
    } catch {
      warn("Could not reach the solver. Retry in a moment.");
    } finally {
      working(false);
      if (proposal || change || fresh)
        window.requestAnimationFrame?.(() =>
          document
            .querySelector(guided && !custom ? ".issue" : ".review,.issue")
            ?.scrollIntoView?.({ block: "nearest" }),
        );
    }
  }
  async function load(file: File) {
    try {
      const list = await guestFile(file);
      await solve(list, true);
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e));
    }
  }
  function guestCSV() {
    const fields = [
      "guest_id",
      "name",
      "family_id",
      "confirmed",
      "needs_access",
      "prefers_warm",
      "together_id",
      "avoid_ids",
      "warmth_priority",
      "avoid_draught",
    ];
    const data = guests.map((g) => [
      g.id,
      g.name,
      g.family,
      +g.confirmed,
      +g.access,
      +g.warm,
      g.group,
      g.avoid.join("|"),
      g.priority ?? "normal",
      Number(!!g.avoidDraft),
    ]);
    saveCSV(
      Papa.unparse({ fields, data }, { escapeFormulae: true }),
      "guest-list.csv",
    );
  }
  function download() {
    const csv =
      seated.length === 0
        ? "table,guest_id,name"
        : Papa.unparse(
            seated
              .map((g) => ({ table: a[g.id], guest_id: g.id, name: g.name }))
              .sort((x, y) => +x.table - +y.table),
            { escapeFormulae: true },
          );
    saveCSV(csv, draft ? (before ? "before.csv" : "after.csv") : "seating.csv");
  }
  const showcase = guided && !custom;
  function resetDemo() {
    if (busy) return;
    newChat((n) => n + 1);
    set(demo);
    baseFrom(demo);
    archive([]);
    allow(false);
    setStrategy("stable");
    heatMode(false);
    remember(undefined);
    record("");
    preview(undefined);
    resetView();
    customize(false);
    startTour(-1);
    showFiles(false);
    expand(false);
    markImport(false);
    limitMoves(undefined);
    pinMove(undefined);
    describe("");
    note("");
    document.documentElement.scrollTop = 0;
  }
  function startStep(n: number) {
    startTour(n);
    if (n === 1) heatMode(true);
    if (n === 2) heatMode(false);
    if (n >= 0) {
      if (window.innerWidth <= 950)
        window.requestAnimationFrame?.(() =>
          document
            .querySelector(".demoGuide")
            ?.scrollIntoView?.({ block: "center" }),
        );
      else document.documentElement.scrollTop = 0;
    }
  }
  function scenario(i: number) {
    if (!showcase || busy || draft || manager) return;
    document.documentElement.scrollTop = 0;
    if (tour !== 3 || i !== 0) startTour(-1);
    allow(false);
    const unavailable = () =>
      warn("Reset the demo to try this scenario again.");
    const at = (id: string) =>
      plan.guests.filter((g) => g.confirmed && old[g.id] === id);
    if (i === 0) {
      if (!plan.guests.some((g) => g.group === "M" && !g.confirmed))
        return unavailable();
      return solve(
        plan.guests.map((g) =>
          g.group === "M" ? { ...g, confirmed: true } : g,
        ),
        false,
        undefined,
        { label: "Late RSVP · Malhotra family", focus: "" },
        "stable",
      );
    }
    if (i === 1 || i === 2) {
      const target = plan.tables.find(
        (t) =>
          !t.locked &&
          (i === 1
            ? t.zone === "Warm" &&
              at(t.id).some((g) => g.warm) &&
              !at(t.id).some((g) => g.priority === "required")
            : t.slots > 0 && at(t.id).some((g) => g.access)),
      );
      if (!target) return unavailable();
      heatMode(i === 1);
      return solve(
        plan.guests,
        false,
        undefined,
        {
          label: (i === 1 ? "Heater off · T" : "Blocked aisle · T") + target.id,
          focus: target.id,
          tables: plan.tables.map((t) =>
            t !== target
              ? t
              : i === 1
                ? { ...t, zone: "Indoor" }
                : { ...t, slots: 0 },
          ),
        },
        i === 1 ? "comfort" : "stable",
      );
    }
    const pair = plan.tables
      .filter((t) => !t.locked)
      .map((t) => at(t.id).filter((g) => !g.group))
      .find((v) => v.length >= 2);
    if (!pair) return unavailable();
    const [left, right] = pair;
    return solve(
      plan.guests.map((g) =>
        g === left ? { ...g, avoid: [...g.avoid, right.id] } : g,
      ),
      false,
      undefined,
      {
        label: "Keep apart · " + left.name + " & " + right.name,
        focus: old[left.id],
      },
      "stable",
    );
  }
  // Reserve just the occupied wheelchair positions, then simulate one loss.
  const occupiedAccess =
    !showcase || (!advanced && !testingAccess)
      ? []
      : plan.tables.map((t) => ({
          ...t,
          slots: plan.guests.filter(
            (g) => g.confirmed && g.access && old[g.id] === t.id,
          ).length,
        }));
  const accessLoss = occupiedAccess.find((t) => t.slots > 0);
  const shortage =
    showcase &&
    testingAccess &&
    error.includes("accessible seats requested") &&
    !importPreview &&
    accessLoss;
  const issuePanel = !manager && error && (
    <section className="issue">
      {guided && closure && <h2>Simulated closure · T{closure}</h2>}
      <p role="alert">{error}</p>
      <span>
        The saved chart is unchanged.{" "}
        {shortage
          ? "Restore the missing wheelchair spaces before confirming this layout."
          : guided && closure
            ? "Reopen the table to keep the existing seats."
            : error.includes("together and apart")
              ? "Check the group ID and seat-apart rules."
              : error.toLowerCase().includes("lock")
                ? "Select the locked table to unlock it."
                : error.includes("require ") ||
                    error.includes("winter and access")
                  ? "Use the heatmap to check heater placement and accessible tables."
                  : error.includes("confirmed guests")
                    ? "Choose fewer pending guests or review RSVPs."
                    : "Review the guest list or correct the CSV and retry."}
      </span>
      {shortage && (
        <button
          className="primary"
          onClick={() =>
            solve(
              plan.guests,
              false,
              undefined,
              {
                tables: occupiedAccess.map((t, i) =>
                  t.slots === plan.tables[i].slots ? plan.tables[i] : t,
                ),
                label: "Restore one wheelchair space · T" + shortage.id,
                focus: shortage.id,
              },
              "stable",
            )
          }
        >
          Preview restored access
        </button>
      )}
      {resolutions}
      {!practice && (
        <div className="actions">
          <button onClick={() => jump(".capacities")}>Adjust venue</button>
          <button
            onClick={() => {
              warn("");
              manage({});
            }}
          >
            Review guest rules
          </button>
        </div>
      )}
      <button onClick={() => warn("")}>
        {guided && closure ? "Reopen table" : "Dismiss"}
      </button>
    </section>
  );
  const reviewPanel = draft && (
    <Review
      compact={showcase}
      affectedCount={affected.size}
      rows={rows}
      summary={summary}
      info={info}
      previous={Object.keys(old).length}
      total={Object.keys(draft.previousAssignments).length}
      before={before}
      show={(b) => {
        showBefore(b);
        search("");
        if (showcase && window.innerWidth <= 950)
          document
            .querySelector(".floor")
            ?.scrollIntoView?.({ block: "start" });
      }}
      jump={(id) => {
        select(id);
        search("");
        highlight("All tables");
      }}
      discard={() => {
        preview(undefined);
        startTour(-1);
        resetView();
      }}
      accept={() => {
        startTour(-1);
        if (showcase) setStrategy(draft.strategy ?? strategy);
        commit(draft, importPreview);
        record(info);
        search("");
        if (guided) document.documentElement.scrollTop = 0;
      }}
    />
  );
  return (
    <>
      <header className={guided ? "judgeHead" : practice ? "" : "proHeader"}>
        {guided && (
          <DemoBar
            busy={busy}
            draft={!!draft}
            reset={resetDemo}
            tour={tour}
            start={startStep}
            run={scenario}
            flip={() => showBefore(!before)}
            ask={() => jump(".assistant")}
            canTour={showcase && !draft && !busy && plan === demo}
          />
        )}
        {publicDemo ? (
          <small>Public demo · Use fictional guests only</small>
        ) : (
          <button
            className="homeLink"
            onClick={back}
            disabled={busy || !!draft}
          >
            <Flower /> {guided ? "Professional organizer" : "All weddings"}
          </button>
        )}
        <span
          className="storage"
          role={saved.startsWith("Saved") || practice ? undefined : "alert"}
        >
          {saved}
        </span>
        <button
          className="fileToggle"
          aria-expanded={files}
          onClick={() => showFiles(!files)}
        >
          File tools
        </button>
        <div
          className={"actions fileActions" + (files ? " visibleActions" : "")}
        >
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
          <button
            disabled={busy || !!draft || !guests.length}
            title="Save the complete list with RSVP and seating rules for reimport"
            onClick={guestCSV}
          >
            <Download />
            Guest CSV
          </button>
          <button disabled={busy} onClick={() => window.print()}>
            <Printer />
            Print
          </button>
          <button className="primary" onClick={download}>
            <Download />
            Export {draft ? (before ? "before" : "after") : "plan"}
          </button>
        </div>
      </header>
      <main
        className={
          showcase
            ? "eventStudio showcase" +
              (advanced ? " moreTools" : "") +
              (draft ? " comparing" : "")
            : "eventStudio"
        }
      >
        <section className="title">
          <div>
            <small>
              {[event.date, event.venue].filter(Boolean).join(" · ") ||
                "SEATING STUDIO"}
            </small>
            <h1>{title}</h1>
          </div>
          <div className="actions">
            {undo && !draft && (
              <button
                disabled={busy}
                onClick={() => {
                  set(undo.plan);
                  save(undo.plan, undo.custom);
                  baseFrom(undo.baseline);
                  setStrategy(undo.plan.strategy ?? "stable");
                  customize(undo.custom);
                  record(undo.info);
                  remember(undefined);
                  resetView();
                }}
              >
                <RotateCcw />
                Undo last change
              </button>
            )}
            {!practice && !!guests.length && (
              <button
                className="primary"
                title="Compare four strategies by satisfaction, then prefer fewer moves"
                disabled={busy || !!draft}
                onClick={optimize}
              >
                <Sparkles />
                Generate best seating plan
              </button>
            )}
            {(practice || advanced) && (
              <button disabled={busy || !!draft} onClick={() => solve(guests)}>
                <Sparkles />
                {showcase ? "Improve seating" : "Re-optimize"}
              </button>
            )}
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
        {showcase && (
          <div className="judgeColumn">
            <DemoGuide
              current={draft ?? plan}
              base={draft ? plan : baseline}
              preview={!!draft}
              busy={busy}
              run={scenario}
              summary={summary}
              error={error}
              accepted={!!acceptedInfo}
              tour={tour}
              start={startStep}
              stress={() => {
                const target = plan.tables.find(
                  (t) => t.capacity > 0 && !t.locked,
                );
                if (!target) {
                  warn("Unlock a table to run this test.");
                  return;
                }
                solve(plan.guests, false, undefined, {
                  label: "Table closure · T" + target.id,
                  focus: target.id,
                  tables: plan.tables.map((t) =>
                    t === target ? { ...t, capacity: 0, slots: 0 } : t,
                  ),
                });
                testClosure(target.id);
              }}
              inspect={(id) => {
                if (draft && before) showBefore(false);
                jumpTo((draft ?? plan).previousAssignments[id]);
                explain(id);
                window.requestAnimationFrame?.(() =>
                  document
                    .querySelector(".why[aria-expanded=true]")
                    ?.scrollIntoView?.({ block: "center" }),
                );
              }}
              heat={() => {
                heatMode(true);
                jump(showcase ? ".floor" : ".layout");
              }}
              ask={() => jump(".assistant")}
            />
            {issuePanel}
            {!busy && reviewPanel}
          </div>
        )}
        {!practice && (
          <>
            <div
              className={
                "readiness" +
                (seated.length &&
                !pending.length &&
                !stats(current).cold &&
                !draft &&
                !error
                  ? " ready"
                  : "")
              }
              role="status"
            >
              <b>
                {busy
                  ? progress
                    ? "Comparing strategies · " + progress + "/4"
                    : "Finding a seating plan…"
                  : draft
                    ? "Review before saving"
                    : error
                      ? "Action needed"
                      : !seated.length
                        ? "Waiting for confirmed guests"
                        : stats(current).cold
                          ? "Review warmth requests"
                          : pending.length
                            ? "Confirmed guests seated · RSVPs pending"
                            : "Seating ready"}
              </b>
              <span>
                {seated.length} / {capacity} seated · {pending.length} pending
              </span>
              {!busy && !draft && coldTables.size > 0 && (
                <button
                  title="Confirm heating is available before accepting"
                  onClick={() =>
                    solve(guests, false, undefined, {
                      tables: tables.map((t) =>
                        coldTables.has(t.id) ? { ...t, zone: "Warm" } : t,
                      ),
                      label:
                        "Confirm heating at tables " +
                        [...coldTables].join(", "),
                      focus: [...coldTables][0],
                    })
                  }
                >
                  Preview heating · {coldTables.size}{" "}
                  {coldTables.size === 1 ? "table" : "tables"}
                </button>
              )}
              {!busy && !draft && (
                <button
                  onClick={() => jump(".capacities")}
                  title="Edit seats, warm zones and wheelchair spaces"
                >
                  Venue settings
                </button>
              )}
            </div>
            <button
              className="primary floatAI"
              onClick={() => jump(".assistant")}
            >
              <Sparkles /> Ask AI
            </button>
          </>
        )}
        {!practice && !draft && !busy && (
          <CapacityEditor
            key={"capacity-" + revision}
            tables={tables}
            confirmed={seated.length}
            preview={(next) =>
              solve(guests, false, undefined, {
                tables: next,
                label: "Venue capacity",
                focus: "1",
              })
            }
          />
        )}
        {!practice && (
          <Events
            readings={readings}
            event={event}
            disabled={busy || !!draft}
            apply={(guests) => solve(guests)}
          />
        )}
        <nav className="shortcuts" aria-label="Quick navigation">
          {showcase && draft && (
            <button
              onClick={() => {
                showBefore(!before);
                jump(".floor");
              }}
            >
              {before ? "After" : "Before"}
            </button>
          )}
          <button onClick={() => jump(".eventStudio")}>
            <Flower />
            Overview
          </button>
          <button onClick={() => jump(showcase ? ".floor" : ".layout")}>
            <Armchair />
            Map
          </button>
          <button
            onClick={() => {
              jump("aside");
              document.querySelector<HTMLInputElement>("aside input")?.focus();
            }}
          >
            <Search />
            Find
          </button>
          <button onClick={() => jump(".assistant")}>
            <Sparkles />
            Assistant
          </button>
          {draft ? (
            <button className="primary" onClick={() => jump(".review")}>
              Review
            </button>
          ) : pending.length > 0 && !busy ? (
            <button onClick={() => jump(".invites")}>
              <Users />
              RSVPs
            </button>
          ) : null}
        </nav>
        <nav className="studioNav">
          {showcase && (
            <>
              <button onClick={() => jump("aside")}>Table guests</button>
              {pending.length > 0 && !draft && (
                <button onClick={() => jump(".invites")}>RSVPs</button>
              )}
            </>
          )}
          {practice ? (
            <b>{draft ? "Review the preview below" : stats(plan).task}</b>
          ) : (
            <b>{draft ? "Review the preview below" : "Quick actions"}</b>
          )}
          {!practice && !draft && (
            <button
              disabled={busy}
              onClick={() =>
                document.querySelector<HTMLInputElement>("#csv")?.click()
              }
            >
              Upload guest list
            </button>
          )}
          <button onClick={() => jump(showcase ? ".floor" : ".layout")}>
            Seating map
          </button>
          {practice && (
            <button onClick={() => jump(".assistant")}>
              <Sparkles />
              Ask AI
            </button>
          )}
          <button
            aria-expanded={advanced}
            onClick={() => {
              expand(!advanced);
              if (showcase && !advanced)
                window.requestAnimationFrame?.(() => jump(".optionsPanel"));
            }}
          >
            {advanced ? "Hide planning tools" : "Planning tools"}
          </button>
        </nav>
        {!practice && !guests.length && !draft && (
          <section className="starter">
            <h2>Start with your guest list</h2>
            <p>
              Add guests in Manage guests or import a spreadsheet. Then check
              table capacities, accessible spaces and warmth zones on the map.
            </p>
            <a href="/template.csv" download>
              Download CSV template
            </a>
          </section>
        )}
        <div className="stats">
          {[
            [<Users />, "Guests seated", seated.length],
            [<Armchair />, "Open seats", capacity - seated.length],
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
              seated.filter((g) => g.access).length + " / " + slots,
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
        <div hidden={!advanced && !draft}>
          <Insights
            plan={current}
            base={
              draft
                ? importPreview
                  ? { ...plan, previousAssignments: {} }
                  : plan
                : baseline
            }
            filter={(v) => {
              highlight(v);
              search("");
              document
                .querySelector(".hall")
                ?.scrollIntoView?.({ block: "center" });
            }}
          />
        </div>
        {(publicDemo ||
          cloud ||
          (["127.0.0.1", "localhost", "[::1]"].includes(
            window.location.hostname,
          ) &&
            !import.meta.env.VITE_API_BASE)) && (
          <Assistant
            guided={showcase}
            wedding={event}
            startOpen={assistant}
            key={chatSession}
            plan={plan}
            base={baseline}
            busy={busy}
            draft={!!draft}
            working={working}
            show={(next, label, move, options, cap) => {
              limitMoves(cap);
              resetView();
              pinMove(move);
              markImport(false);
              preview(next);
              describe(label);
              note(choices[next.strategy!][0] + " · Local assistant");
              setStrategy(next.strategy!);
              compare(options ?? []);
              select(
                move?.table ??
                  Object.keys(next.previousAssignments)
                    .map((i) =>
                      next.previousAssignments[i] !== old[i]
                        ? next.previousAssignments[i]
                        : null,
                    )
                    .find(Boolean) ??
                  "1",
              );
            }}
          />
        )}
        <div
          className="optionsPanel"
          hidden={!advanced && (!practice || !results.length)}
        >
          <StrategyBar
            simple={showcase}
            plan={plan}
            draft={draft}
            busy={busy}
            strategy={strategy}
            setStrategy={(v) => {
              setStrategy(v);
              compare([]);
              warn("");
            }}
          />
          <section className="scenarios">
            <div className="actions">
              <button
                disabled={busy || !!(draft && importPreview)}
                onClick={benchmark}
              >
                Compare strategies
              </button>
              {showcase && accessLoss && (
                <button
                  disabled={
                    busy || !!draft || plan.tables.some((t) => t.locked)
                  }
                  title="Test one fewer wheelchair space than guests need"
                  onClick={() => {
                    startTour(-1);
                    solve(
                      plan.guests,
                      false,
                      undefined,
                      {
                        tables: occupiedAccess.map((t) =>
                          t === accessLoss ? { ...t, slots: t.slots - 1 } : t,
                        ),
                        label: "Wheelchair shortage",
                        focus: accessLoss.id,
                      },
                      "stable",
                    );
                    testAccess(true);
                  }}
                >
                  Test wheelchair shortage
                </button>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={auto}
                  disabled={busy || !!draft}
                  onChange={(e) => allow(e.target.checked)}
                />{" "}
                Auto-resolve by unlocking one table
              </label>
              <details>
                <summary>Scenario history ({history.length})</summary>
                {history.length === 0 && (
                  <p>
                    Up to eight previous charts stay in this tab until reset.
                  </p>
                )}
                {history.map((h, i) => (
                  <button
                    key={i}
                    disabled={busy || !!draft}
                    onClick={() => {
                      commit(h.plan, true);
                      customize(h.custom);
                      setStrategy(h.plan.strategy ?? "stable");
                      record("");
                      resetView();
                    }}
                  >
                    Restore {i === 0 ? "latest" : "−" + (i + 1)} · {h.label}
                  </button>
                ))}
              </details>
            </div>
            {auto && (
              <p>
                For RSVP, venue, move and optimization conflicts, apply a
                verified single unlock immediately. Guest edits, imports and
                group changes always need review.
              </p>
            )}
            {notice && <p role="status">{notice}</p>}
            {!!results.length && (
              <ComparisonList
                items={results}
                base={plan}
                pick={(p, msg) => {
                  if (!draft) {
                    markImport(false);
                    pinMove(undefined);
                    limitMoves(undefined);
                    describe("Strategy comparison");
                  }
                  preview(p);
                  setStrategy(p.strategy!);
                  showBefore(false);
                  note(choices[p.strategy!][0] + " · " + msg);
                  explain("");
                }}
              />
            )}
          </section>
          {cloud && !practice && (
            <CloudVersions
              wedding={event}
              disabled={!!draft || busy || saved !== "Saved to cloud"}
              restore={(p) => {
                commit(p, true);
                setStrategy(p.strategy ?? "stable");
                resetView();
                record("");
              }}
            />
          )}
          {!cloud && (
            <Shelf
              key={guided ? chatSession : event.id}
              temporary={guided}
              shelfKey={
                "shaadigraph:snapshots:v1" + (practice ? "" : ":" + event.id)
              }
              plan={plan}
              custom={custom}
              disabled={busy || !!draft}
              restore={(s) => {
                commit(s.plan, true);
                setStrategy(s.plan.strategy ?? "stable");
                customize(s.custom);
                resetView();
                record("");
              }}
            />
          )}
        </div>
        <Checks plan={current} jump={jumpTo} />
        {manager && (
          <Guests
            resolutions={resolutions}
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
        {!showcase && issuePanel}
        {busy ? (
          <p className="solving" role="status">
            Finding a seating plan…
          </p>
        ) : draft ? (
          !showcase && reviewPanel
        ) : pending.length ? (
          <Invitations
            pending={pending}
            confirm={(ids) =>
              solve(
                guests.map((g) =>
                  ids.includes(g.id) ? { ...g, confirmed: true } : g,
                ),
              )
            }
          />
        ) : guests.length ? (
          <p>All RSVPs confirmed{acceptedInfo && " · " + acceptedInfo}</p>
        ) : null}
        <div className="layout">
          <section className="panel">
            <div className="row">
              <h2>Venue plan {draft && (before ? "· Before" : "· After")}</h2>
              <button
                className="heatToggle"
                aria-pressed={heat}
                onClick={() => heatMode(!heat)}
              >
                <Flame />
                Heatmap
              </button>
              <div className="legend">
                <span>● Warm</span> ● Indoor{" "}
                <em>{showcase ? "● Cold air" : "● Draught"}</em>
              </div>
            </div>
            {!draft && !busy && (!guided || advanced) && (
              <LayoutEditor
                key={revision}
                tables={tables}
                save={(next) => commit({ ...plan, tables: next })}
              />
            )}
            <div className="filters">
              {[
                "All tables",
                "Open seats",
                "Accessible",
                "Warm",
                "Locked",
                "Closed",
                ...(draft ? ["Changed tables"] : []),
              ].map((f) => (
                <button
                  key={f}
                  aria-pressed={view === f}
                  onClick={() => highlight(f)}
                >
                  {f}
                </button>
              ))}
            </div>
            {heat && (
              <HeatControls
                table={selected}
                plan={current}
                disabled={!!draft || busy}
                apply={(tables, label) =>
                  solve(guests, false, undefined, {
                    tables,
                    label,
                    focus: table,
                  })
                }
              />
            )}
            <p className="dragtip">
              {drag
                ? "Green tables pass initial checks. Red tables are blocked. The solver verifies swaps and separations."
                : "Select a table to see its guests. Use Move to change seats, or drag a guest onto the map. Swipe to see more tables."}
            </p>
            <Floor rows={before ? [] : rows}>
              <div className={heat ? "hall thermal" : "hall"}>
                <div className="stage">✧　 WEDDING STAGE　 ✧</div>
                <div className="grid">
                  {tables.map((t) => {
                    const reason = blocked(plan, drag, t);
                    const count = seated.filter((g) => a[g.id] === t.id).length;
                    const match =
                      (view === "All tables" ||
                        (view === "Open seats" && count < t.capacity) ||
                        (view === "Accessible" && t.slots > 0) ||
                        (view === "Locked" && t.locked) ||
                        (view === "Closed" && !t.capacity) ||
                        (view === "Changed tables" && affected.has(t.id)) ||
                        view === t.zone) &&
                      (!query.trim() || hits.some((g) => a[g.id] === t.id));
                    return (
                      <button
                        data-seat={t.id}
                        data-drop={
                          drag ? (reason ? "blocked" : "candidate") : undefined
                        }
                        onDragEnter={(e) => {
                          if (drag && !reason) e.preventDefault();
                        }}
                        onDragOver={(e) => {
                          if (drag && !reason) {
                            e.preventDefault();
                            if (e.dataTransfer)
                              e.dataTransfer.dropEffect = "move";
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          dragging("");
                          if (!drag || reason || busy || draft) return;
                          const name = guests.find((g) => g.id === drag)!.name;
                          solve(guests, false, undefined, {
                            move: { id: drag, table: t.id },
                            focus: t.id,
                            label: "Move " + name + " to T" + t.id,
                          });
                        }}
                        title={
                          reason ||
                          "Table " +
                            t.id +
                            " · " +
                            count +
                            "/" +
                            t.capacity +
                            " · " +
                            t.zone +
                            (!t.capacity ? " closed" : "") +
                            " · " +
                            t.slots +
                            " accessible"
                        }
                        key={t.id}
                        style={{
                          ...(t.position == null
                            ? {}
                            : {
                                gridRow: Math.floor(t.position / 8) + 1,
                                gridColumn: (t.position % 8) + 1,
                              }),
                          ...(heat && t.capacity
                            ? {
                                backgroundColor:
                                  "hsl(" +
                                  (t.zone === "Warm"
                                    ? 22
                                    : t.zone === "Draught"
                                      ? 205
                                      : 43) +
                                  " 85% " +
                                  (92 -
                                    Math.abs(
                                      (live(t.id) ?? temperature(t, tables)) -
                                        18,
                                    ) *
                                      5) +
                                  "%)",
                              }
                            : undefined),
                        }}
                        aria-label={
                          "Table " +
                          t.id +
                          ", " +
                          count +
                          " guests, " +
                          t.zone +
                          (showcase && coldTables.has(t.id)
                            ? ", warmth request unmet"
                            : "") +
                          (heat
                            ? ", " +
                              (live(t.id) ?? temperature(t, tables)) +
                              (live(t.id) == null
                                ? " degrees estimated"
                                : " degrees measured")
                            : "") +
                          (t.locked ? ", locked" : "") +
                          (!t.capacity ? ", closed" : "")
                        }
                        aria-pressed={table === t.id}
                        className={
                          t.zone +
                          (!t.capacity ? " closed" : "") +
                          (match ? "" : " dim") +
                          (affected.has(t.id) ? " changed" : "") +
                          (showcase && coldTables.has(t.id) ? " chilly" : "")
                        }
                        onClick={() => {
                          select(t.id);
                          search("");
                          if (showcase || window.innerWidth <= 950)
                            jumpTo(t.id);
                          else
                            document.querySelector("aside")?.scrollTo?.(0, 0);
                        }}
                      >
                        <svg
                          viewBox="0 0 80 80"
                          key={draft ? (before ? "before" : "after") : "saved"}
                        >
                          {Array.from({ length: t.capacity }, (_, i) => (
                            <circle
                              key={i}
                              cx={
                                40 +
                                33 * Math.cos((i * 2 * Math.PI) / t.capacity)
                              }
                              cy={
                                40 +
                                33 * Math.sin((i * 2 * Math.PI) / t.capacity)
                              }
                              r={Math.min(4, 88 / t.capacity)}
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
                        {showcase && coldTables.has(t.id) && (
                          <span
                            className="coldFlag"
                            title="Warmth request unmet"
                          >
                            !
                          </span>
                        )}
                        {heat && (
                          <span className="degrees">
                            {t.capacity
                              ? (live(t.id) ?? temperature(t, tables)) +
                                "°" +
                                (live(t.id) == null ? "" : " •")
                              : "Closed"}
                          </span>
                        )}
                        {t.locked && (
                          <span className="lockBadge">
                            <LockKeyhole />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <small>↑　 MAIN ENTRANCE　 ↑</small>
              </div>
            </Floor>
          </section>
          <aside className="panel">
            <div className="tableJump">
              <button
                aria-label="Previous table"
                disabled={table === "1"}
                onClick={() => jumpTo(String(+table - 1))}
              >
                ‹
              </button>
              <select
                aria-label="Jump to table"
                value={table}
                onChange={(e) => jumpTo(e.target.value)}
              >
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    Table {t.id} · {t.zone} ·{" "}
                    {seated.filter((g) => a[g.id] === t.id).length}/{t.capacity}
                  </option>
                ))}
              </select>
              <button
                aria-label="Next table"
                disabled={+table === tables.length}
                onClick={() => jumpTo(String(+table + 1))}
              >
                ›
              </button>
            </div>
            <div className="search">
              <Search />
              <input
                type="search"
                aria-label="Find a guest"
                placeholder="Name, family or #ID"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <div className="row">
              <h2>{query ? "Matches" : "Table " + num(table)}</h2>
              <b>
                {query ? hits.length : here.length + " / " + selected.capacity}
              </b>
            </div>
            {!query && (
              <div className="muted">
                {selected.zone} zone · {here.filter((g) => g.access).length}/
                {selected.slots} accessible seats used
              </div>
            )}
            {!query && !draft && !busy && (
              <TableTools
                key={table + "-" + revision}
                table={selected}
                here={here}
                tables={tables}
                propose={(proposal) =>
                  solve(guests, false, undefined, proposal)
                }
                lock={() => {
                  commit({
                    ...plan,
                    tables: tables.map((t) =>
                      t.id === table ? { ...t, locked: !t.locked } : t,
                    ),
                  });
                  warn("");
                  record("");
                }}
              />
            )}
            {!query && draft && affected.has(table) && (
              <div className="tableDiff">
                {draft.tables.find((t) => t.id === table) !==
                  plan.tables.find((t) => t.id === table) && (
                  <div>Table settings changed</div>
                )}
                {rows
                  .filter((r) => r.from === table || r.to === table)
                  .map((r) => (
                    <div key={r.id}>
                      {r.to === table ? "＋" : "−"} {r.name} ·{" "}
                      {r.to === table
                        ? r.from
                          ? "from T" + r.from
                          : "joining"
                        : r.to
                          ? "to T" + r.to
                          : "leaving"}
                    </div>
                  ))}
              </div>
            )}
            {query && !hits.length && (
              <p role="status">
                No seated guest found. Check the spelling or use Manage guests
                for pending invitations.
              </p>
            )}
            {hits.map((g) => (
              <div
                key={g.id}
                className="guestLine"
                draggable={
                  !busy &&
                  !draft &&
                  !tables.find((t) => t.id === a[g.id])?.locked
                }
                onDragStart={(e) => {
                  if (busy || draft) return e.preventDefault();
                  dragging(g.id);
                  e.dataTransfer.setData(
                    "application/x-shaadigraph-seat",
                    g.id,
                  );
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={() => dragging("")}
              >
                <div>
                  <button
                    className="person"
                    key={g.id}
                    disabled={!query && (busy || !!draft)}
                    onClick={() => {
                      if (query) {
                        jumpTo(a[g.id]);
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
                  <button
                    className="why"
                    aria-label={"Why this table for " + g.name + " #" + g.id}
                    aria-expanded={why === g.id}
                    onClick={() => explain(why === g.id ? "" : g.id)}
                  >
                    Why?
                  </button>
                </div>
                {why === g.id && (
                  <Explanation
                    guest={g}
                    plan={current}
                    previous={
                      draft && !before && !importPreview ? plan : undefined
                    }
                  />
                )}
              </div>
            ))}
            {!hits.length && <p>No guests found</p>}
          </aside>
        </div>
        <footer>
          {practice
            ? "Practice mode resets on exit."
            : cloud
              ? "Accepted changes sync to your account."
              : "Accepted changes save in this browser."}{" "}
          Find saved versions under Planning tools.{" "}
          <a href="/template.csv" download>
            CSV template
          </a>
        </footer>
      </main>
      <PrintChart
        plan={current}
        title={title + (draft ? (before ? " · Before" : " · Proposed") : "")}
      />
    </>
  );
}
function App() {
  const hash = window.location.hash;
  const [mode, change] = useState<Mode>(
    hash === "#demo" ? "demo" : hash === "#organizer" ? "organizer" : "home",
  );
  function choose(next: Mode) {
    window.history.replaceState(
      null,
      "",
      window.location.pathname +
        window.location.search +
        (next === "home" ? "" : "#" + next),
    );
    change(next);
    document.documentElement.scrollTop = 0;
  }
  if (!publicDemo && hash.startsWith("#invite=")) return <GuestPage />;
  if (cloud)
    return (
      <Account>
        <Organizer Studio={Studio} demo={demo} />
      </Account>
    );
  if (publicDemo || mode === "demo")
    return (
      <Studio
        event={{
          id: "demo",
          name: "Aarav & Mira",
          venue: "Sample wedding",
          date: "",
          plan: demo,
          custom: false,
          revision: "",
          archived: false,
        }}
        assistant={false}
        saved="Hackathon demo · resets on exit"
        save={() => {}}
        back={() => choose("organizer")}
      />
    );
  if (mode === "organizer")
    return <Organizer Studio={Studio} demo={demo} choose={choose} />;
  return <ModePicker choose={choose} />;
}
createRoot(document.getElementById("root")!).render(
  <>
    <Utilities />
    <App />
  </>,
);
if (import.meta.env.PROD && window.navigator.serviceWorker)
  window.navigator.serviceWorker
    .register("/sw.js")
    .catch(() => console.warn("Offline cache unavailable"));
window.addEventListener("hashchange", () => window.location.reload());
