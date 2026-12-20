import { worker } from "./build-worker.mjs";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
function run(cmd, args, input = "") {
  return new Promise((resolve, reject) => {
    const child = execFile(
      cmd,
      args,
      { timeout: 45000, maxBuffer: 65536 },
      (error, text) => (error ? reject(error) : resolve(text.trim())),
    );
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}
let compiler,
  busy = false;
async function build(server) {
  const directory = await mkdtemp(join(tmpdir(), "shaadi-"));
  server.httpServer?.once("close", () =>
    rm(directory, { recursive: true, force: true }),
  );
  const path = join(directory, "coach");
  await run("swiftc", [
    "-parse-as-library",
    fileURLToPath(new URL("./advisor.swift", import.meta.url)),
    "-o",
    path,
  ]);
  return path;
}
export default {
  server: {
    host: "127.0.0.1",
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
  plugins: [
    worker(),
    {
      name: "on-device-coach",
      apply: "serve",
      configureServer(server) {
        server.middlewares.use("/local-coach", async (req, res) => {
          const send = (status, answer = "") => {
            res.writeHead(status, {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
            });
            res.end(JSON.stringify({ answer }));
          };
          if (
            req.method !== "POST" ||
            req.headers["content-type"] !== "application/json" ||
            !["127.0.0.1:5173", "localhost:5173"].includes(req.headers.host) ||
            req.headers.origin !== "http://" + req.headers.host
          )
            return send(403);
          if (process.platform !== "darwin" || busy) return send(503);
          busy = true;
          try {
            let body = "";
            req.setEncoding("utf8");
            for await (const chunk of req) {
              body += chunk;
              if (body.length > 1500) return send(413);
            }
            const { question, counts } = JSON.parse(body);
            const keys = [
              "seats",
              "confirmed",
              "pending",
              "accessiblePositions",
              "accessRequests",
              "unmetWarmth",
              "tables",
            ];
            if (
              typeof question !== "string" ||
              question.length > 240 ||
              !keys.every(
                (k) =>
                  Number.isInteger(counts?.[k]) &&
                  counts[k] >= 0 &&
                  counts[k] <= 500,
              )
            )
              return send(400);
            compiler ??= build(server).catch((e) => {
              compiler = undefined;
              throw e;
            });
            const text = await run(
              await compiler,
              [],
              [
                counts.confirmed + counts.pending === 0
                  ? "The guest list is empty."
                  : "There are guests on the list.",
                counts.pending ? "Waiting on RSVPs." : "No pending RSVPs.",
                counts.confirmed + counts.pending > counts.seats
                  ? "There may be a seat shortage."
                  : "Invitations fit the total capacity.",
                counts.accessRequests
                  ? "Some guests require accessible seating."
                  : "",
                counts.unmetWarmth ? "Some warmth requests are unmet." : "",
              ].join(" ") +
                "\nQuestion: " +
                question,
            );
            send(200, text);
          } catch {
            send(503);
          } finally {
            busy = false;
          }
        });
      },
    },
  ],
};
