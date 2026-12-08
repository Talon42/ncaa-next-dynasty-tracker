import assert from "node:assert/strict";
import test from "node:test";
import { parseDb08TableDirectory, sliceDb08TableBytes } from "../src/import/decoder/db08.js";
import { extractDb08ChunksFromDynastySave } from "../src/import/decoder/extractDynastyDb.js";

function makeDb08(tableName, payload) {
  // Synthetic DB08 container with one directory entry and opaque table bytes.
  const db = new Uint8Array(32 + payload.length);
  const header = new DataView(db.buffer);
  db.set([0x44, 0x42, 0x00, 0x08]);
  header.setUint32(8, db.length, true);
  header.setUint32(16, 1, true);
  db.set(new TextEncoder().encode(tableName), 24);
  db.set(payload, 32);
  return db;
}

test("a prefixed dynasty save exposes the primary and offseason table directories", () => {
  const primary = makeDb08("SEAI", [1, 2, 3]);
  const offseason = makeDb08("RCYR", [4, 5]);
  const save = Uint8Array.of(1, 0, ...primary, ...offseason);
  const { db1Bytes, db2Bytes } = extractDb08ChunksFromDynastySave(save);

  assert.deepEqual(sliceDb08TableBytes(db1Bytes, parseDb08TableDirectory(db1Bytes).byName.get("SEAI")),
    Uint8Array.of(1, 2, 3));
  assert.deepEqual(sliceDb08TableBytes(db2Bytes, parseDb08TableDirectory(db2Bytes).byName.get("RCYR")),
    Uint8Array.of(4, 5));
});

test("a truncated primary or offseason database is rejected", () => {
  const primary = makeDb08("SEAI", [1, 2, 3]);
  const offseason = makeDb08("RCYR", [4, 5]);
  assert.throws(() => extractDb08ChunksFromDynastySave(primary.subarray(0, -1)), /invalid dynasty database/);
  assert.throws(() => extractDb08ChunksFromDynastySave(Uint8Array.of(...primary, ...offseason.subarray(0, -1))),
    /invalid offseason database/);
});
