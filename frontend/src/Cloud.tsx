/** @jsxImportSource ./locale */
import { Amplify } from "@aws-amplify/core";
import {
  getCurrentUser,
  fetchAuthSession,
  signIn,
  signUp,
  signOut,
  confirmSignUp,
  resetPassword,
  confirmResetPassword,
  resendSignUpCode,
} from "@aws-amplify/auth";
import { useState, useEffect, type ReactNode } from "react";
import type { Wedding } from "./Organizer";
const endpoint = import.meta.env.VITE_ORGANIZER_API;
export const cloud = Boolean(endpoint);
if (cloud)
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: import.meta.env.VITE_POOL,
        userPoolClientId: import.meta.env.VITE_CLIENT,
      },
    },
  });
let owner = "";
export function accountKey() {
  return cloud ? owner : "local";
}
export async function request(action: string, params: object = {}) {
  const token = (await fetchAuthSession()).tokens?.idToken;
  if (!token || token.payload.sub !== owner)
    throw Error("Sign in again and reload the page.");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token.toString(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, ...params }),
    signal: AbortSignal.timeout(35000),
  });
  if (response.status === 401)
    throw Error("Please verify your email and sign in again.");
  const result = await response.json();
  if (!response.ok)
    throw Error(result.error || "Cloud service unavailable. Please retry.");
  return result;
}
export async function getEvents() {
  const all: Wedding[] = [];
  let cursor = "";
  do {
    const page = await request("list", { cursor });
    all.push(...page.events);
    cursor = page.cursor;
  } while (cursor);
  return all.sort(
    (a, b) =>
      (a.date || "9999").localeCompare(b.date || "9999") ||
      a.name.localeCompare(b.name),
  );
}
export function Account({ children }: { children: ReactNode }) {
  const [session, login] = useState(!cloud),
    [busy, wait] = useState(cloud),
    [email, change] = useState(""),
    [step, next] = useState("Sign in"),
    [msg, note] = useState("");
  async function current() {
    const user = await getCurrentUser();
    owner = user.userId;
    change(user.signInDetails?.loginId ?? "");
    login(true);
  }
  useEffect(() => {
    if (cloud)
      current()
        .catch(() => login(false))
        .finally(() => wait(false));
  }, []);
  async function action(f: () => Promise<void>) {
    wait(true);
    note("");
    try {
      await f();
    } catch (e) {
      note(e instanceof Error ? e.message : "Please retry.");
    } finally {
      wait(false);
    }
  }
  if (session)
    return (
      <>
        {cloud && (
          <div className="accountBar">
            {email}
            <button
              disabled={busy}
              onClick={() => {
                if (window.confirm("Sign out? Unsaved previews will close."))
                  action(async () => {
                    await signOut();
                    owner = "";
                    login(false);
                    next("Sign in");
                    location.reload();
                  });
              }}
            >
              Sign out
            </button>
            {msg}
          </div>
        )}
        {children}
      </>
    );
  const verify = step === "Verify email",
    forgot = step === "Forgot password",
    reset = step === "New password",
    signup = step === "Create account";
  return (
    <main className="login panel">
      <small>SHAADIGRAPH · ORGANIZER</small>
      <h1>{step}</h1>
      <p>
        {verify || reset
          ? "Enter the code sent to your email."
          : "Access your weddings from any device."}
      </p>
      <form
        key={step}
        onSubmit={(ev) => {
          ev.preventDefault();
          const data = new FormData(ev.currentTarget),
            password = String(data.get("password") ?? ""),
            confirmationCode = String(data.get("code") ?? "").trim(),
            username = email.trim();
          action(async () => {
            if (signup) {
              await signUp({
                username,
                password,
                options: { userAttributes: { email: username } },
              });
              next("Verify email");
            } else if (verify) {
              await confirmSignUp({ username, confirmationCode });
              next("Sign in");
              note("Email verified. Sign in to continue.");
            } else if (forgot) {
              await resetPassword({ username });
              next("New password");
            } else if (reset) {
              await confirmResetPassword({
                username,
                confirmationCode,
                newPassword: password,
              });
              next("Sign in");
              note("Password changed. Sign in again.");
            } else {
              const result = await signIn({ username, password });
              if (result.isSignedIn) await current();
              else if (result.nextStep.signInStep === "CONFIRM_SIGN_UP")
                next("Verify email");
              else note("Please reset your password to continue.");
            }
          });
        }}
      >
        <label>
          Email
          <input
            type="email"
            autoComplete="username"
            value={email}
            required
            onChange={(e) => change(e.target.value)}
          />
        </label>
        {(verify || reset) && (
          <label>
            Email code
            <input name="code" required autoComplete="one-time-code" />
          </label>
        )}
        {!verify && !forgot && (
          <label>
            Password
            <input
              type="password"
              name="password"
              required
              autoComplete={
                signup || reset ? "new-password" : "current-password"
              }
            />
          </label>
        )}
        {(signup || reset) && (
          <p>
            Use at least 12 characters with upper and lower case letters, a
            number and a symbol.
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Please wait…" : step}
        </button>
      </form>
      <p role="status">{msg}</p>
      <div className="actions">
        {(step === "Sign in"
          ? ["Create account", "Forgot password", "Verify email"]
          : ["Sign in"]
        ).map((v) => (
          <button
            key={v}
            disabled={busy}
            onClick={() => {
              note("");
              next(v);
            }}
          >
            {v}
          </button>
        ))}
        {verify && (
          <button
            disabled={busy || !email}
            onClick={() =>
              action(async () => {
                await resendSignUpCode({ username: email.trim() });
                note("New code requested.");
              })
            }
          >
            Resend code
          </button>
        )}
      </div>
    </main>
  );
}

export function CloudVersions({
  wedding,
  disabled,
  restore,
}: {
  wedding: Wedding;
  disabled: boolean;
  restore: (p: Wedding["plan"]) => void;
}) {
  const [slot, choose] = useState("1"),
    [msg, note] = useState(""),
    [busy, wait] = useState(false);
  async function version(action: string) {
    wait(true);
    note("");
    try {
      const data = await request(action, {
        id: wedding.id,
        revision: wedding.revision,
        slot,
      });
      if (action === "snapshot") note("Cloud version " + slot + " saved.");
      else if (
        window.confirm(
          "Restore version " +
            slot +
            " from " +
            new Date(data.date * 1000).toLocaleString() +
            "? This replaces the guest list and chart. You can undo the change.",
        )
      )
        restore(data.plan);
    } catch (e) {
      note(e instanceof Error ? e.message : "Unable to open this version.");
    } finally {
      wait(false);
    }
  }
  return (
    <details className="shelf">
      <summary>Saved plans</summary>
      <p>
        Keep up to three versions with this wedding. Each version includes the
        guest list and table settings.
      </p>
      <div className="actions">
        <select
          aria-label="Cloud version"
          value={slot}
          disabled={disabled || busy}
          onChange={(e) => {
            choose(e.target.value);
            note("");
          }}
        >
          {["1", "2", "3"].map((v) => (
            <option key={v} value={v}>
              Version {v}
            </option>
          ))}
        </select>
        <button
          disabled={disabled || busy}
          onClick={() => {
            if (
              window.confirm(
                "Save the current wedding over version " + slot + "?",
              )
            )
              version("snapshot");
          }}
        >
          Save version
        </button>
        <button disabled={disabled || busy} onClick={() => version("restore")}>
          Restore version
        </button>
      </div>
      <p role="status">{msg}</p>
    </details>
  );
}
