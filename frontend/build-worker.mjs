import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
export function worker() {
  return {
    name: "offline-shell",
    apply: "build",
    writeBundle(options) {
      const dir = options.dir;
      const files = [
        "index.html",
        "app.webmanifest",
        "icon-192.png",
        "icon-512.png",
        "demo.json",
        "template.csv",
        ...readdirSync(dir + "/assets").map((f) => "assets/" + f),
      ];
      const hash = createHash("sha256");
      for (const f of files) hash.update(readFileSync(dir + "/" + f));
      const code = readFileSync(
        new URL("./worker.js", import.meta.url),
        "utf8",
      );
      hash.update(code);
      writeFileSync(
        dir + "/sw.js",
        "const version='shaadi-" +
          hash.digest("hex").slice(0, 16) +
          "',shell=" +
          JSON.stringify(files.map((f) => "/" + f)) +
          ";\n" +
          code,
      );
    },
  };
}
