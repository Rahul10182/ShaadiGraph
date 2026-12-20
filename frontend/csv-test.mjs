import { JSDOM } from "jsdom";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import Papa from "papaparse";
import { setTimeout as delay } from "node:timers/promises";

const base = "http://127.0.0.1:5173";
const { window } = new JSDOM('<div id="root"></div>', { url: base });
const { document } = window;
Object.assign(globalThis, {
  window,
  document,
  FormData: window.FormData,
  MutationObserver: window.MutationObserver,
});
const request = globalThis.fetch;
let pending, exported;
globalThis.fetch = (url, options) => {
  assert.equal(new URL(url, base).origin, base, "Only local requests allowed");
  return (pending = request(new URL(url, base), options));
};
window.HTMLAnchorElement.prototype.click = function () {
  exported = request(this.href).then((r) => r.text());
};
const entry = readFileSync("dist/index.html", "utf8").match(
  /src="(\/assets\/[^"]+\.js)"/,
)[1];
await import("./dist" + entry);
const button = (text) =>
  [...document.querySelectorAll("button")].find((b) =>
    b.textContent.trim().startsWith(text),
  );
async function settle() {
  await delay(0);
  await pending;
  for (let i = 0; i < 300; i++) {
    await delay(10);
    if (
      button("Discard") ||
      (button("Import CSV") && !button("Import CSV").disabled)
    )
      return;
  }
  throw Error("Unexpected state: " + document.body.textContent.slice(0, 300));
}
await delay(20);
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const createWedding = async (name) => {
  button("New wedding").click();
  await delay(20);
  const form = document.querySelector(".organizer dialog form");
  button("Add guests later").click();
  await delay(30);
  const fillSetup = async (key, v) => {
    const el = form.elements.namedItem(key);
    Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set.call(el, v);
    el.dispatchEvent(new window.Event("input", { bubbles: true }));
    await delay(25);
  };
  await fillSetup("name", name);
  form.requestSubmit();
  await delay(25);
  await fillSetup("tables", "4");
  form.requestSubmit();
  await delay(25);
  form.requestSubmit();
  await settle();
  assert.equal(document.querySelector("h1").textContent, name);
  assert.equal(document.querySelectorAll(".grid button").length, 4);
};
const goHome = async () => {
  button("All weddings").click();
  await delay(30);
  assert.ok(document.querySelector(".organizer"));
};
assert.ok(document.querySelector(".modePicker"));
button("Open organizer").click();
await delay(30);

const resize = async (selector, size) => {
  const field = document.querySelector(selector);
  Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set.call(field, String(size));
  field.dispatchEvent(new window.Event("input", { bubbles: true }));
  await delay(20);
};
// The wizard must not save while an organizer explores strategy choices.
const setupClick = async (label) => {
  button(label).click();
  await delay(30);
};
await setupClick("New wedding");
const setupUpload = document.querySelector(".setup input[type=file]");
Object.defineProperty(setupUpload, "files", {
  value: [
    new File([readFileSync("public/template.csv", "utf8")], "guests.csv"),
  ],
});
setupUpload.dispatchEvent(new window.Event("change", { bubbles: true }));
await delay(30);
await setupClick("Continue");
await resize(".setup [name=name]", "Wizard review");
await setupClick("Continue");
await resize(".setup [name=accessible]", 0);
await resize(".setup [name=warm]", 0);
await setupClick("Continue");
assert.match(
  document.querySelector(".setup [role=alert]").textContent,
  /accessible spaces needed/,
);
assert.match(
  document.querySelector(".setup [role=alert]").textContent,
  /2 more required warm seats needed/,
);
await setupClick("Review suggested venue");
await setupClick("Continue");
await setupClick("Generate best seating plan");
for (
  let i = 0;
  i < 300 && !document.querySelector(".setup .strategyCards");
  i++
)
  await delay(20);
assert.equal(
  document.querySelectorAll(".setup .strategyCards button").length,
  4,
);
document.querySelector(".setup details summary").click();
document.querySelector(".setup .strategyCards button:last-child").click();
await delay(30);
assert.ok(
  document.querySelector(
    ".setup .strategyCards button:last-child[aria-pressed=true]",
  ),
);
await setupClick("Cancel");
assert.equal(document.querySelectorAll(".weddings section").length, 0);
console.log(
  "PASS guest-first onboarding, shortage recovery, four strategies and cancellation",
);
await createWedding("Anya and Dev");
await resize(".capacities input", 4);
button("Apply to unlocked").click();
await delay(20);
await resize(".sizeGrid input", 12);
button("Preview seating changes").click();
await settle();
assert.equal(document.querySelectorAll(".stats strong")[1].textContent, "24");
button("Accept").click();
await settle();
assert.match(
  document.querySelector(".capacities summary").textContent,
  /24 seats/,
);
const upload = document.querySelector("#csv");
Object.defineProperty(upload, "files", {
  value: [
    new File([readFileSync("public/template.csv", "utf8")], "template.csv"),
  ],
});
upload.dispatchEvent(new window.Event("change", { bubbles: true }));
await settle();
assert.match(
  document.querySelector(".review").textContent,
  /Replace guest list/,
);
assert.ok(button("All weddings").disabled);
button("Accept").click();
await settle();
await goHome();
await createWedding("Zara and Noor");
assert.equal(document.querySelector(".stats strong").textContent, "0");
await goHome();
assert.equal(document.querySelectorAll(".weddings section").length, 2);
button("Open wedding").click();
await settle();
assert.equal(document.querySelector(".stats strong").textContent, "2");
await goHome();
document.querySelector(".weddings .actions button:last-child").click();
await delay(30);
assert.equal(document.querySelectorAll(".weddings section").length, 1);
button("Restore").click();
await delay(30);
assert.equal(document.querySelectorAll(".weddings section").length, 2);
console.log(
  "PASS Organizer · multiple weddings, import preview, autosave, isolated plans, archive and restore",
);
const savedWeddings = JSON.stringify(window.localStorage);
button("Switch mode").click();
await delay(30);
button("Start demo").click();
await settle();
assert.ok(document.querySelector(".demoGuide"));
assert.equal(document.querySelector(".events"), null);
button("Seat the family").click();
await settle();
assert.match(document.querySelector(".demoResults").textContent, /393\/396/);
assert.match(
  document.querySelector(".review").textContent,
  /3 existing guests moved/,
);
button("Accept").click();
await settle();
assert.match(document.querySelector(".demoResults").textContent, /400/);
button("Test a closed table").click();
await settle();
assert.match(
  document.querySelector(".issue").textContent,
  /400 confirmed guests for 390 seats/,
);
button("Reopen table").click();
await settle();
assert.equal(document.querySelector(".issue"), null);
button("Professional organizer").click();
await delay(40);
assert.equal(JSON.stringify(window.localStorage), savedWeddings);
assert.equal(document.querySelectorAll(".weddings section").length, 2);
button("Hackathon demo").click();
await settle();
assert.equal(document.querySelector(".stats strong").textContent, "396");
console.log(
  "PASS Mode selection, family preview, table closure, recovery and organizer isolation",
);
await settle();
button("Planning tools").click();
await settle();
const metrics = () =>
  [...document.querySelectorAll("article strong")].map((s) => s.textContent);
const error = () => document.querySelector("[role=alert]")?.textContent || "";
async function chart() {
  button("Export").click();
  const csv = await exported;
  const parsed = Papa.parse(csv, { header: true });
  assert.deepEqual(parsed.meta.fields, ["table", "guest_id", "name"]);
  return parsed.data;
}
const frames = [];
function record(caption, focus = "main") {
  if (process.env.RECORD_DEMO !== "1") return;
  const root = document.getElementById("root");
  const snapshot = root.cloneNode(true);
  const inputs = root.querySelectorAll('input[type="checkbox"]');
  snapshot.querySelectorAll('input[type="checkbox"]').forEach((box, i) => {
    box.toggleAttribute("checked", inputs[i].checked);
  });
  frames.push({
    caption,
    focus,
    html: snapshot.innerHTML,
  });
}
const startPlan = await chart();
// Verify the heatmap uses the preview's venue, not the saved venue.
const clickControl = async (text) => {
  button(text).click();
  await settle();
};
for (const [i, label] of [
  "Heater failure",
  "Wheelchair access blocked",
  "Keep relatives apart",
].entries()) {
  await clickControl(label);
  const proposed = await chart();
  assert.equal(proposed.length, 396);
  const seat = (id) => proposed.find((g) => g.guest_id === String(id)).table;
  if (i === 0) {
    assert.equal(metrics()[2], "110 / 116");
    assert.match(
      document.querySelector(".demoRules").textContent,
      /6 warmth requests unmet/,
    );
  }
  if (i === 1) {
    assert.equal(metrics()[3], "10 / 18");
    assert.notEqual(seat(1), "1");
  }
  if (i === 2) assert.notEqual(seat(6), seat(7));
  await clickControl("Before");
  assert.deepEqual(await chart(), startPlan);
  await clickControl("After");
  await clickControl("Accept");
  assert.deepEqual(await chart(), proposed);
  await clickControl("Reset demo");
  assert.deepEqual(await chart(), startPlan);
  assert.equal(JSON.stringify(window.localStorage), savedWeddings);
}
console.log(
  "PASS demo heater, blocked access and separation scenarios with accept, reset and comparison",
);
await clickControl("Planning tools");
await clickControl("Test wheelchair shortage");
assert.match(error(), /10 accessible seats requested. Only 9/);
await clickControl("Preview restored access");
assert.equal(metrics()[3], "10 / 10");
assert.deepEqual(await chart(), startPlan);
await clickControl("Discard");
await clickControl("Reset demo");
await clickControl("Guided tour");
for (let step = 0; step < 3; step++) await clickControl("Next");
await clickControl("Seat the family");
assert.match(document.querySelector(".tourText").textContent, /5\/5/);
assert.match(document.querySelector(".impact").textContent, /99.24%/);
await clickControl("Finish");
await clickControl("Discard");
assert.deepEqual(await chart(), startPlan);
console.log("PASS guided tour and wheelchair shortage recovery");
const chat = document.querySelector(".assistant");
chat.querySelector("summary").click();
const ask = async (q, expected) => {
  const field = chat.querySelector("input");
  assert.ok(!field.disabled, q);
  Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set.call(field, q);
  field.dispatchEvent(new window.Event("input", { bubbles: true }));
  await delay(5);
  chat.querySelector("form button").click();
  for (let i = 0; i < 1200; i++) {
    await delay(25);
    if (!field.disabled || document.querySelector(".review")) break;
  }
  const msg = chat.querySelector("[role=log]>div:last-child p")?.textContent;
  assert.match(msg, expected, q + " yielded " + msg);
};
await ask("How many wheelchair spaces are available?", /accessible positions/);
await ask("kitne log aa rahe hain", /396 seated/);
await ask("How many seats are free?", /396 seated, 4 open seats/);
await ask("कितनी सीटें खाली हैं?", /4 सीटें खाली/);
await ask("kitni seats khali hain", /396 seated/);
await ask("स्कोर कम क्यों है?", /संतुष्टि/);
await ask("Where is #6?", /Table 1/);
await ask("Move him to table 2", /Preview only/);
assert.equal((await chart()).find((g) => g.guest_id === "6").table, "2");
await clickControl("Discard");
await ask("#६ को टेबल २ पर बैठाओ", /पूर्वावलोकन/);
await clickControl("Discard");
await ask("#6 ko table 2 pe bithao", /Preview only/);
await clickControl("Discard");
await ask("Move #1 to table 2", /No change/);
await ask("Move #6 to table 99", /Specify/);
await ask("Move #9999 to table 2", /exact guest/);
await ask("Move #6 and #8 to table 3", /exact guest/);
await ask("Do not move #6 to table 3", /Try/);
await ask("Sharma family ke 5 aur log aa rahe hain", /No exact match/);
await ask("Malhotra family ke 4 aur log aa rahe hain", /Confirm 4/);
assert.equal(+metrics()[0], 400);
await clickControl("Discard");
await ask("What happens if two heaters stop working?", /Specify/);
await ask("टेबल १ का हीटर बंद है", /Indoor/);
await clickControl("Discard");
await ask("#6 ko heater ke paas bithao", /Require warm/);
await clickControl("Discard");
assert.deepEqual(await chart(), startPlan);
await ask("Table 1 ka heater band ho gaya", /Indoor/);
await clickControl("Accept");
const heatedBase = await chart();
await ask("Improve warmth with at most 0 moves", /Keep this chart/);
await ask("Improve warmth with at most 1 move", /Recommended preview/);
const constrained = await chart();
assert.equal(
  constrained.filter(
    (g) => heatedBase.find((h) => h.guest_id === g.guest_id).table !== g.table,
  ).length,
  1,
);
await clickControl("Discard");
await ask("Prioritize winter comfort", /Recommended preview/);
assert.equal(document.querySelectorAll(".strategyCards button").length, 4);
await clickControl("Discard");
await clickControl("Undo last change");
assert.deepEqual(await chart(), startPlan);
await ask("give me recommendations", /Keep this chart|Recommended preview/);
if (button("Discard")) await clickControl("Discard");
await ask("Suggest improvements", /Keep this chart|Recommended preview/);
if (button("Discard")) await clickControl("Discard");
await ask("please book flights", /Try/);
const localFetch = globalThis.fetch;
try {
  globalThis.fetch = async () => {
    throw new Error("Offline test");
  };
  await ask("Move #6 to table 2", /Local solver unavailable/);
} finally {
  globalThis.fetch = localFetch;
}
assert.deepEqual(await chart(), startPlan);
assert.ok(!button("Discard"));
await ask("Where is #6?", /Table 1/);
await clickControl("Clear chat");
assert.equal(chat.querySelector("[role=log]").textContent, "");
chat.querySelector("summary").click();
await clickControl("Reset demo");
console.log(
  "PASS Local assistant · English, Hindi, Hinglish, follow-up, blocked moves, guest IDs, family RSVP, thermal simulations, recommendations, score and undo",
);
assert.match(document.querySelector(".ring").textContent, /^\d+%$/);
const seat = (id) => document.querySelector('[data-seat="' + id + '"]');
const dispatch = (el, type) =>
  el.dispatchEvent(
    Object.assign(new window.Event(type, { bubbles: true, cancelable: true }), {
      dataTransfer: { setData() {} },
    }),
  );
const accessGuest = document.querySelector(".guestLine");
dispatch(accessGuest, "dragstart");
await delay(25);
assert.equal(seat(2).dataset.drop, "blocked");
dispatch(seat(2), "drop");
await settle();
assert.deepEqual(await chart(), startPlan);
assert.ok(!button("Discard"));
const origin = document.querySelectorAll(".guestLine")[5];
dispatch(origin, "dragstart");
await delay(25);
assert.equal(seat(1).dataset.drop, "blocked");
assert.equal(seat(2).dataset.drop, "candidate");
dispatch(seat(2), "drop");
await settle();
assert.equal((await chart()).find((g) => g.guest_id === "6").table, "2");
assert.ok(button("Replay moves"));
button("Compare strategies").click();
for (let i = 0; i < 500 && !document.querySelector(".strategyCards"); i++)
  await delay(60);
assert.equal(
  document.querySelectorAll(".strategyCards button:enabled").length,
  4,
);
for (const option of document.querySelectorAll(".strategyCards button")) {
  option.click();
  await settle();
  assert.equal((await chart()).find((g) => g.guest_id === "6").table, "2");
}
await clickControl("Discard");
assert.deepEqual(await chart(), startPlan);
document.querySelector(".toolButtons button").click();
await settle();
document.querySelector(".scenarios input").click();
await settle();
await clickControl("Confirm all");
assert.match(document.body.textContent, /Automatically applied/);
assert.equal(+metrics()[0], 400);
assert.equal(document.querySelectorAll(".lockBadge").length, 0);
await clickControl("Undo last change");
assert.equal(document.querySelectorAll(".lockBadge").length, 1);
assert.deepEqual(await chart(), startPlan);
await clickControl("Restore −2");
assert.equal(document.querySelectorAll(".lockBadge").length, 0);
await clickControl("Reset demo");
assert.equal(document.querySelector(".scenarios input").checked, false);
console.log(
  "PASS Drag targets, pinned strategy comparisons, satisfaction, auto-unlock, undo and scenario history",
);
await clickControl("Heatmap");
assert.equal(document.querySelectorAll(".degrees").length, 40);
const startTemperature = document.querySelector(".degrees").textContent;
[...document.querySelectorAll(".heatControls button")]
  .find((b) => b.textContent.trim() === "Heater failure")
  .click();
await settle();
assert.notEqual(
  document.querySelector(".degrees").textContent,
  startTemperature,
);
assert.equal(metrics()[2], "107 / 116");
await clickControl("Before");
assert.equal(document.querySelector(".degrees").textContent, startTemperature);
await clickControl("After");
await clickControl("Why?");
assert.match(document.querySelector(".explain").textContent, /unmet/);
await clickControl("Discard");
assert.deepEqual(await chart(), startPlan);
await clickControl("Heatmap");
const setStrategy = async (s) => {
  const field = document.querySelector(".strategies select");
  field.value = s;
  field.dispatchEvent(new window.Event("change", { bubbles: true }));
  await settle();
};
for (const [strategy, met] of [
  ["stable", 11],
  ["balanced", 12],
  ["comfort", 13],
  ["family", 13],
]) {
  await setStrategy(strategy);
  await clickControl("Heatmap");
  [...document.querySelectorAll(".heatControls button")]
    .find((b) => b.textContent.trim() === "Heater failure")
    .click();
  await settle();
  assert.ok(document.querySelector(".review"));
  assert.ok(
    document
      .querySelectorAll(".strategyHead strong")[1]
      .textContent.endsWith(met + "/13"),
  );
  await clickControl("Discard");
  await clickControl("Heatmap");
  assert.deepEqual(await chart(), startPlan);
}
for (const [strategy, label] of [
  ["family", "Family first"],
  ["balanced", "Balanced"],
  ["comfort", "Winter comfort"],
  ["stable", "Move fewer guests"],
]) {
  await setStrategy(strategy);
  await clickControl("Improve seating");
  assert.ok(document.querySelector(".review").textContent.includes(label));
  await clickControl("Discard");
}
const importText = async (text) => {
  const input = document.querySelector("#csv");
  Object.defineProperty(input, "files", {
    value: [new File([text], "test.csv")],
    configurable: true,
  });
  input.dispatchEvent(new window.Event("change", { bubbles: true }));
  await settle();
};
const winterCSV = readFileSync("public/template.csv", "utf8");
await importText(winterCSV);
assert.equal(error(), "");
assert.equal(+metrics()[0], 2);
assert.equal(document.querySelector(".ring").textContent, "100%");
assert.match(
  document.querySelector(".insights").textContent,
  /Unchanged seats .*—/,
);
await clickControl("Why?");
assert.match(
  document.querySelector(".explain").textContent,
  /High priority warmth met/,
);
assert.match(
  document.querySelector(".explain").textContent,
  /draught protection met/,
);
await clickControl("Guest CSV");
const winterRows = Papa.parse(await exported, { header: true }).data;
assert.equal(winterRows[0].avoid_draught, "1");
assert.equal(winterRows[1].warmth_priority, "required");
await importText(winterCSV.replace("high", "urgent"));
assert.match(error(), /warmth_priority/);
await importText(winterCSV.replace("high,1", "high,8"));
assert.match(error(), /avoid_draught/);
await clickControl("Reset demo");
for (const fixture of [
  "02-together-and-apart",
  "03-group-of-11",
  "04-three-accessible-together",
]) {
  await importText(readFileSync("../demo-csv/" + fixture + ".csv", "utf8"));
  assert.ok(error());
  assert.ok(document.querySelector(".remedies button"));
  assert.deepEqual(await chart(), startPlan);
  document.querySelector(".remedies button").click();
  await settle();
  assert.equal(error(), "");
  assert.equal(
    +metrics()[0],
    fixture.startsWith("02") ? 4 : fixture.startsWith("03") ? 11 : 3,
  );
  await clickControl("Discard");
  assert.deepEqual(await chart(), startPlan);
}
console.log(
  "PASS Winter map, heater failure, 4 strategies, explanations, priority CSV and 3 verified fixes",
);

const selectValue = async (label, value) => {
  const field = [...document.querySelectorAll(".tableTools label")]
    .find((l) => l.textContent.startsWith(label))
    .querySelector("select");
  field.value = value;
  field.dispatchEvent(new window.Event("change", { bubbles: true }));
  await settle();
};
document.querySelector(".toolButtons button").click();
await settle();
assert.equal(document.querySelectorAll(".lockBadge").length, 1);
assert.ok(button("Move").disabled);
document.querySelector(".shelf summary").click();
await settle();
const nameInput = document.querySelector(".shelf input");
Object.getOwnPropertyDescriptor(
  window.HTMLInputElement.prototype,
  "value",
).set.call(nameInput, "Saved test");
nameInput.dispatchEvent(new window.Event("input", { bubbles: true }));
await settle();
button("Save plan").click();
await settle();
assert.equal(JSON.stringify(window.localStorage), savedWeddings);
button("Unlock").click();
await settle();
document.querySelector(".savedRow button").click();
await settle();
assert.equal(document.querySelectorAll(".lockBadge").length, 1);
button("Delete").click();
await settle();
button("Confirm delete").click();
await settle();
assert.equal(document.querySelectorAll(".savedRow").length, 0);
document.querySelector(".shelf summary").click();
await settle();

button("Confirm all").click();
await settle();
assert.match(error(), /lock/);
assert.deepEqual(await chart(), startPlan);
button("Unlock").click();
await settle();
button("Edit").click();
await settle();
await selectValue("Capacity", "8");
button("Preview table edit").click();
await settle();
assert.equal(metrics()[1], "2");
button("Before").click();
await settle();
assert.equal(metrics()[1], "4");
button("Discard").click();
await settle();
button("Move").click();
await settle();
await selectValue("Guest", "6");
await selectValue("Destination", "2");
button("Preview move").click();
await settle();
assert.equal((await chart()).find((g) => g.guest_id === "6").table, "2");
assert.equal(document.querySelectorAll(".printChart section div").length, 396);
button("Discard").click();
await settle();
button("Reset demo").click();
await settle();
console.log(
  "PASS Local save, restore, delete, table locks, capacity change, move, printable roster and before/after",
);

record(
  "Four relatives just confirmed. Only four seats are left, each at a different table.",
);
button("Choose guests").click();
await settle();
document.querySelector(".choices input").click();
await settle();
assert.match(document.body.textContent, /4 selected/);
record(
  "Select the Malhotra family together. The group must share one table.",
  ".invites",
);
button("Preview selected").click();
await settle();
assert.equal(+metrics()[0], 400);
assert.equal(document.querySelectorAll(".grid .changed").length, 4);
assert.match(document.body.textContent, /3 existing guests moved/);
record(
  "The solver finds a plan for 400 guests. Exactly three existing guests change tables.",
  ".review",
);
button("Changes CSV").click();
const changes = Papa.parse(await exported, { header: true }).data;
assert.equal(changes.length, 7);
assert.equal(changes.filter((row) => row.from && row.to).length, 3);
button("Before").click();
await settle();
assert.deepEqual(await chart(), startPlan);
assert.equal(+metrics()[0], 396);
record(
  "Before: one open seat at each of four tables. Green outlines mark the tables that will change.",
  ".layout",
);
button("After").click();
await settle();
assert.equal(metrics()[2], "120 / 120");
const resultPlan = await chart();
assert.equal(resultPlan.length, 400);
record(
  "After: all four relatives sit together, with all 120 warmth requests met.",
  ".layout",
);
button("Accept").click();
await settle();
assert.deepEqual(await chart(), resultPlan);
record(
  "Accept the plan and export the seating chart. The guest CSV also saves the rules for the next session.",
);
button("Undo last change").click();
await settle();
assert.deepEqual(await chart(), startPlan);
button("Choose guests").click();
await settle();
document.querySelectorAll(".choices input")[1].click();
await settle();
button("Preview selected").click();
await settle();
assert.equal(+metrics()[0], 397);
button("Accept").click();
await settle();
assert.match(document.body.textContent, /3 pending RSVPs/);
button("Guest CSV").click();
const roster = Papa.parse(await exported, { header: true }).data;
assert.equal(roster.length, 400);
assert.equal(roster.filter((g) => g.confirmed === "0").length, 3);
assert.equal(roster[0].avoid_ids, "10");
console.log(
  "PASS Day 3 family selection, individual confirmation, comparison, acceptance, undo and exports",
);

const expected = {
  1: 11,
  7: 400,
  8: 400,
  9: 20,
  10: 121,
  11: 10,
  12: 11,
  13: 6,
  14: 0,
  15: 8,
  16: 4,
  25: 400,
};
const failures = {
  2: /together and apart/,
  3: /11 guests.*10/,
  4: /3 accessible.*2/,
  5: /accessible/,
  6: /seats/,
  17: /unique|duplicate/i,
  18: /own ID/,
  19: /Unknown guest ID 999/,
  20: /needs_access.*0.*1/,
  21: /Missing name/,
  22: /Missing guest ID/,
  23: /No guest records/,
  24: /row 2/,
  26: /500/,
  27: /1,000/,
};
const files = readdirSync("../demo-csv")
  .filter((s) => s.endsWith(".csv"))
  .sort();
assert.equal(files.length, 27);
let failed = 0;
for (const name of files) {
  const n = parseInt(name);
  try {
    button("Reset demo").click();
    await settle();
    const before = await chart();
    const input = document.querySelector("#csv");
    const file = new File([readFileSync("../demo-csv/" + name)], name);
    Object.defineProperty(input, "files", {
      value: [file],
      configurable: true,
    });
    input.dispatchEvent(new window.Event("change", { bubbles: true }));
    await settle();
    const initial = await chart();
    if (failures[n]) {
      assert.match(error(), failures[n]);
      assert.deepEqual(initial, before);
    } else {
      assert.equal(error(), "");
      assert.equal(+metrics()[0], expected[n]);
      assert.equal(initial.length, expected[n]);
      assert.equal(new Set(initial.map((g) => g.guest_id)).size, expected[n]);
      const counts = Object.values(Object.groupBy(initial, (g) => g.table)).map(
        (g) => g.length,
      );
      assert.ok(counts.every((c) => c <= 10));
      if (n === 9) assert.equal(metrics()[3], "20 / 20");
      if (n === 10) assert.equal(metrics()[2], "120 / 121");
      if (n === 11) assert.deepEqual(metrics().slice(2), ["6 / 10", "10 / 20"]);
      if (n === 12) assert.equal(counts.length, 2);
      if (n === 13) {
        assert.deepEqual(counts, [2, 2, 2]);
        assert.equal(
          new Set(
            initial.filter((g) => +g.guest_id % 2 === 1).map((g) => g.table),
          ).size,
          3,
        );
      }
      if (n === 16)
        assert.deepEqual(
          initial.map((g) => g.name).sort(),
          ["Mehta, Riya", "Sam Roy", "Sam Roy", "दीया शर्मा"].sort(),
        );
      if ([1, 7, 14, 15, 25].includes(n)) {
        button("Confirm all").click();
        await settle();
        if ([14, 15].includes(n)) {
          assert.equal(error(), "");
          assert.equal(+metrics()[0], n === 14 ? 4 : 10);
          assert.match(document.body.textContent, /0 existing guests moved/);
          if (n === 15)
            assert.deepEqual(metrics().slice(2), ["10 / 10", "2 / 20"]);
          assert.equal(new Set((await chart()).map((g) => g.table)).size, 1);
          button("Discard").click();
          await settle();
        } else {
          assert.match(error(), n === 1 ? /together and apart/ : /seats/);
          if (n === 1)
            record(
              "Conflicting family rules? ShaadiGraph explains the conflict and keeps the previous 11 seats intact.",
              ".issue",
            );
        }
        assert.deepEqual(await chart(), initial);
      }
    }
    console.log("PASS", name, error() || metrics().join(" | "));
  } catch (e) {
    failed++;
    console.log("FAIL", name, e.message.slice(0, 180), error());
  }
}
console.log(files.length - failed, "passed,", failed, "failed");
process.exitCode = failed ? 1 : 0;
if (frames.length && failed === 0) {
  const { writeFileSync } = await import("node:fs");
  const { renderReplay } = await import("./replay.mjs");
  writeFileSync("../ShaadiGraph-backup.html", renderReplay(frames));
}
window.close();
