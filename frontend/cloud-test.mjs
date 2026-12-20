// Build a temporary UI with a fake identity provider. No credentials or AWS calls.
import { build } from "vite";
import { JSDOM } from "jsdom";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
const outDir = await mkdtemp(tmpdir() + "/wedding-ui-");
try {
  const mock = {
    name: "test-session",
    enforce: "pre",
    resolveId(id) {
      if (id === "@aws-amplify/auth" || id === "@aws-amplify/core")
        return "\0" + id;
    },
    load(id) {
      if (id === "\0@aws-amplify/core")
        return "export const Amplify={configure(){}}";
      if (id === "\0@aws-amplify/auth")
        return `
let signed=false
export async function getCurrentUser(){if(!signed)throw Error();return {userId:"a",signInDetails:{loginId:"organizer@example.invalid"}}}
export async function fetchAuthSession(){return {tokens:{idToken:{payload:{sub:"a"},toString:()=>"mock"}}}}
export async function signIn(){signed=true;return {isSignedIn:true}}
export async function signOut(){signed=false}
export async function signUp(){}
export async function resetPassword(){}
export async function confirmResetPassword(){}
export async function confirmSignUp(){}
export async function resendSignUpCode(){}
`;
    },
  };
  const bundle = await build({
    configFile: false,
    envFile: false,
    logLevel: "error",
    plugins: [mock],
    define: {
      "import.meta.env.VITE_ORGANIZER_API": '"/mock"',
      "import.meta.env.VITE_API_BASE": '"/solver"',
    },
    build: { outDir },
  });
  const file = bundle.output.find((x) => x.isEntry).fileName;
  const { window } = new JSDOM('<div id="root"></div>', {
    url: "http://127.0.0.1:5173/",
  });
  const { document } = window;
  Object.assign(globalThis, {
    window,
    document,
    MutationObserver: window.MutationObserver,
    FormData: window.FormData,
  });
  window.confirm = () => true;
  const demo = JSON.parse(await readFile("public/demo.json", "utf8"));
  let events = [],
    questions = 0;
  globalThis.fetch = async (url, opts) => {
    if (url === "/demo.json") return Response.json(demo);
    assert.equal(url, "/mock");
    assert.equal(opts.headers.Authorization, "Bearer mock");
    const body = JSON.parse(opts.body);
    if (body.action === "list") return Response.json({ events });
    if (body.action === "portal" && ["status", "sync"].includes(body.op))
      return Response.json({ published: false });
    if (body.action === "save") {
      events = [{ ...body.event, revision: "v1" }];
      return Response.json({ revision: "v1" });
    }
    if (body.action === "history")
      return Response.json({ messages: [{ q: "Hi", a: "Previous advice" }] });
    if (body.action === "ask") {
      questions++;
      return Response.json({ answer: "Planner advice" });
    }
    if (body.action === "clear") return Response.json({ messages: [] });
    throw Error("Unexpected call");
  };
  await import(pathToFileURL(outDir + "/" + file));
  const button = (t) =>
    [...document.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === t,
    );
  async function click(t) {
    assert.ok(button(t), t);
    button(t).click();
    await delay(40);
  }
  const fill = (selector, v) => {
    const field = document.querySelector(selector);
    Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set.call(field, v);
    field.dispatchEvent(new window.Event("input", { bubbles: true }));
  };
  await delay(60);
  await click("Create account");
  fill("[type=email]", "organizer@example.invalid");
  fill("[type=password]", "test-only-input");
  await click("Create account");
  fill("[name=code]", "test");
  await click("Verify email");
  await click("Forgot password");
  await click("Forgot password");
  fill("[name=code]", "test");
  fill("[type=password]", "test-only-input");
  await click("New password");
  fill("[type=password]", "test-only-input");
  await click("Sign in");
  const fileInput = document.querySelector(".transfer input");
  const backup = {
    id: "old",
    name: "Test Wedding",
    date: "",
    venue: "",
    custom: true,
    archived: false,
    plan: demo,
    revision: "old",
  };
  Object.defineProperty(fileInput, "files", {
    value: [new File([JSON.stringify(backup)], "wedding.json")],
  });
  fileInput.dispatchEvent(new window.Event("change", { bubbles: true }));
  await delay(100);
  assert.equal(events.length, 1);
  assert.notEqual(events[0].id, "old");
  assert.equal(window.localStorage.length, 0);
  await click("Ask AI");
  assert.match(document.body.textContent, /Previous advice/);
  await click("Planning coach");
  await click("What should I check first?");
  assert.equal(questions, 1);
  assert.match(document.body.textContent, /Planner advice/);
  await click("Clear chat");
  assert.doesNotMatch(document.body.textContent, /Planner advice/);
  await click("All weddings");
  await click("Refresh");
  assert.match(document.body.textContent, /Test Wedding/);
  window.close();
  console.log(
    "PASS Mock cloud UI · registration, verification, password reset, login, migration, history, coach and refresh",
  );
} finally {
  await rm(outDir, { recursive: true, force: true });
}
