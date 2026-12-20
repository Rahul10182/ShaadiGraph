import Papa from "papaparse";
import type { Guest } from "./Guests";
export async function guestFile(file: File): Promise<Guest[]> {
  const rows = Papa.parse<Record<string, string>>(await file.text(), {
    header: true,
    skipEmptyLines: "greedy",
  });
  if (!rows.data.length)
    throw Error("No guest records. Add rows below the CSV header.");
  if (rows.errors.length) {
    const issue = rows.errors[0];
    const where = issue.row == null ? "" : " on row " + (issue.row + 2);
    throw Error("CSV problem" + where + ": " + issue.message);
  }
  const list = rows.data.map((r, i) => {
    const row = i + 2;
    if (!r.guest_id?.trim()) throw Error("Missing guest ID on row " + row);
    if (!r.name?.trim()) throw Error("Missing name on row " + row);
    for (const field of ["confirmed", "needs_access", "prefers_warm"]) {
      if (!["1", "0"].includes(r[field]))
        throw Error("Row " + row + ": " + field + " must be 0 or 1.");
    }
    const priority = r.warmth_priority?.trim() || "normal";
    if (priority !== "normal" && priority !== "required" && priority !== "high")
      throw Error(
        "Row " + row + ": warmth_priority must be normal, high or required.",
      );
    if (priority !== "normal" && r.prefers_warm !== "1")
      throw Error(
        "Row " + row + ": set prefers_warm to 1 for priority warmth.",
      );
    if (r.avoid_draught && !["0", "1"].includes(r.avoid_draught))
      throw Error("Row " + row + ": avoid_draught must be 0 or 1.");
    return {
      priority: priority as NonNullable<Guest["priority"]>,
      avoidDraft: r.avoid_draught === "1",
      id: r.guest_id.trim(),
      name: r.name.trim(),
      confirmed: r.confirmed === "1",
      access: r.needs_access === "1",
      warm: r.prefers_warm === "1",
      family: r.family_id || "",
      group: r.together_id || "",
      avoid: (r.avoid_ids || "").split("|").filter(Boolean),
    };
  });
  return list;
}
