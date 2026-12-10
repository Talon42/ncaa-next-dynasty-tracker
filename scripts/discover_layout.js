import fs from "node:fs";
import { readTableLayout } from "../src/import/decoder/decodeWithLayout.js";
import { extractDb08ChunksFromDynastySave } from "../src/import/decoder/extractDynastyDb.js";
import { parseDb08TableDirectory, sliceDb08TableBytes } from "../src/import/decoder/db08.js";
import { OFFSEASON_RECRUIT_TABLES, RECRUIT_FIELDS, TRANSFER_FIELDS } from "../src/domain/recruiting/recruiting.js";

const dynastyFile = process.env.DYNASTY_FILE || process.argv[2];
if (!dynastyFile) {
  console.error("Usage: node scripts/discover_layout.js <NCAA Next dynasty save>");
  process.exit(2);
}

const { db1Bytes, db2Bytes } = extractDb08ChunksFromDynastySave(fs.readFileSync(dynastyFile));
const { byName } = parseDb08TableDirectory(db1Bytes);
const tables = {
  SEAI: ["SEYR", "SEWN", "SERW", "SEOW"],
  MOIN: ["MTYP", "MCSA", "MPSA"],
  MCOV: ["SEWN", "TGID", "PGID", "MHTX", "MCTX"],
  INJY: ["PGID", "INJL"],
  WQTS: ["SEWN", "SGNM", "GQTR", "GASC", "GHSC"],
  MRCT: RECRUIT_FIELDS,
  TRAN: TRANSFER_FIELDS,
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

if (db2Bytes) {
  const { byName } = parseDb08TableDirectory(db2Bytes);
  for (const [name, requiredFields] of Object.entries(OFFSEASON_RECRUIT_TABLES)) {
    const entry = byName.get(name);
    if (!entry) throw new Error("Missing offseason table " + name);
    const { fields } = readTableLayout(sliceDb08TableBytes(db2Bytes, entry));
    for (const field of requiredFields) {
      if (![0, 2, 3].includes(fields.get(field)?.kind)) throw new Error("Missing supported field " + name + "." + field);
    }
  }
}

const url = new URL("../src/import/decoder/layouts/ncaa_next_required_layout.json", import.meta.url);
function formatTables(entries) {
  return Object.entries(entries).map(([name, fields]) => "    " + JSON.stringify(name) + ": " + JSON.stringify(fields)).join(",\n");
}
fs.writeFileSync(url, '{\n  "format": "dynasty-tracker-tdb-fields",\n  "tables": {\n'
  + formatTables(tables) + '\n  },\n  "offseasonTables": {\n' + formatTables(OFFSEASON_RECRUIT_TABLES) + '\n  }\n}\n');
