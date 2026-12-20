/** @jsxImportSource ./locale */
import { useState, useEffect } from "react";
import { hindi, tr } from "./locale/translate";
import { cloud, request, accountKey } from "./Cloud";
import { publish } from "./Portal";
import type { Wedding } from "./Organizer";
const prefix = "wedding-outbox:";
const key = (w: Wedding) => prefix + accountKey() + ":" + w.id;
export function queue(w: Wedding, save: boolean) {
  window.localStorage.setItem(key(w), JSON.stringify({ w, save }));
  window.dispatchEvent(new Event("outbox"));
}
export function dequeue(w: Wedding) {
  window.localStorage.removeItem(key(w));
}
export function drafts() {
  const pending: { w: Wedding; save: boolean }[] = [];
  for (const k of Object.keys(window.localStorage))
    if (k.startsWith(prefix + accountKey() + ":"))
      pending.push(JSON.parse(window.localStorage.getItem(k)!));
  return pending;
}
let syncing = false;
export async function sync() {
  if (syncing || window.navigator.onLine === false) return;
  syncing = true;
  try {
    for (const entry of drafts()) {
      const prior = window.localStorage.getItem(key(entry.w));
      let w = entry.w;
      if (entry.save && cloud) {
        const r = await request("save", { event: w });
        w = { ...w, revision: r.revision };
        if (prior !== window.localStorage.getItem(key(w)))
          throw Error(
            "Local edits changed during sync. Please review before continuing.",
          );
        queue(w, false);
      }
      const queued = window.localStorage.getItem(key(w));
      if (cloud || window.localStorage.getItem("published:" + w.id))
        await publish(w, true);
      if (queued !== window.localStorage.getItem(key(w))) continue;
      dequeue(w);
      window.dispatchEvent(new CustomEvent("wedding-synced", { detail: w }));
    }
  } finally {
    syncing = false;
  }
}
export function Utilities() {
  const [install, offer] = useState<any>(null),
    [online, status] = useState(window.navigator.onLine !== false),
    [msg, note] = useState("");
  useEffect(() => {
    const ready = (e: Event) => {
      e.preventDefault();
      offer(e);
    };
    const update = () => {
      status(window.navigator.onLine !== false);
    };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    update();
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <div className="utility">
      {!online && (hindi ? "ऑफ़लाइन" : "Offline")}
      {msg}
      <button
        onClick={() => {
          if (
            document.querySelector(".review,dialog[open]") &&
            !window.confirm(tr("Reload and discard unsaved changes?"))
          )
            return;
          window.localStorage.setItem("sg-lang", hindi ? "en" : "hi");
          window.location.reload();
        }}
      >
        {hindi ? "English" : "हिन्दी"}
      </button>
      <button
        onClick={() => {
          if (install) {
            install.prompt();
            offer(null);
          } else
            note(
              hindi
                ? "समर्थित ब्राउज़र के मेन्यू में होम स्क्रीन पर जोड़ें चुनें।"
                : "Use Add to Home Screen in a supported browser on the HTTPS site.",
            );
        }}
      >
        {hindi ? "ऐप इंस्टॉल करें" : "Install app"}
      </button>
    </div>
  );
}
