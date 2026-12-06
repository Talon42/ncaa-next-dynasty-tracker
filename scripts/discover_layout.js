import fs from "node:fs";
import { readTableLayout } from "../src/tdb/decodeWithLayout.js";
import { extractDb08ChunksFromDynastySave } from "../src/tdb/extractDynastyDb.js";
import { parseDb08TableDirectory, sliceDb08TableBytes } from "../src/tdb/db08.js";
import { RECRUIT_FIELDS } from "../src/recruiting.js";

const dynastyFile = process.env.DYNASTY_FILE || process.argv[2];
if (!dynastyFile) {
  console.error("Usage: node scripts/discover_layout.js <NCAA Next dynasty save>");
  process.exit(2);
}

const { db1Bytes } = extractDb08ChunksFromDynastySave(fs.readFileSync(dynastyFile));
const { byName } = parseDb08TableDirectory(db1Bytes);
const tables = {
  SEAI: ["SEYR", "SEWN", "SERW", "SEOW"],
  MOIN: ["MTYP", "MCSA"],
  MRCT: RECRUIT_FIELDS,
};
const dataTables = ["TEAM", "SCHD", "TSSE", "BOWL", "COCH", "PRLU", "PLAY", "PSOF", "PSDE", "PSKI", "PSKP", "PSOL", "AAPL", "OSPA"];
for (const name of [...Object.keys(tables), ...dataTables]) {
  const entry = byName.get(name);
  if (!entry) throw new Error("Missing table " + name);

  const { fields } = readTableLayout(sliceDb08TableBytes(db1Bytes, entry));
  // Numeric and fixed-string columns. Types and offsets are read from each save.
  const supported = [...fields].filter(([, field]) => [0, 2, 3].includes(field.kind)).map(([field]) => field);
  for (const field of tables[name] ?? []) {
    if (!supported.includes(field)) throw new Error("Missing supported field " + name + "." + field);
  }
  tables[name] ??= supported;
}

const url = new URL("../src/tdb/layouts/ncaa_next_required_layout.json", import.meta.url);
const lines = Object.entries(tables).map(([name, fields]) => "    " + JSON.stringify(name) + ": " + JSON.stringify(fields));
fs.writeFileSync(url, '{\n  "format": "dynasty-tracker-tdb-fields",\n  "tables": {\n' + lines.join(",\n") + '\n  }\n}\n');
