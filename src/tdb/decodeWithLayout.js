import { readAscii4, readU32LE } from "./db08.js";

const TABLE_HEADER_SIZE = 0x28;
const FIELD_DESCRIPTOR_SIZE = 16;
const latin1Decoder = new TextDecoder("iso-8859-1");

export function readTableLayout(tableBytes) {
  if (tableBytes.length < TABLE_HEADER_SIZE) throw new Error("Truncated table header");

  const view = new DataView(tableBytes.buffer, tableBytes.byteOffset, tableBytes.byteLength);
  const recordSizeBytes = view.getUint32(8, true);
  const capacity = view.getUint16(0x14, true);
  const recordCount = view.getUint16(0x16, true);
  const fieldCount = view.getUint8(0x1c);
  const recordDataOffset = TABLE_HEADER_SIZE + FIELD_DESCRIPTOR_SIZE * fieldCount;
  const storedRecordBytes = tableBytes.length - recordDataOffset;
  const fullRecordBytes = recordSizeBytes * capacity;
  const compactEmpty = recordCount === 0 && storedRecordBytes === 0;
  // The offseason prospect table can append a 16-byte index after its records.
  const indexed = view.getUint8(0x1d) === 1 && storedRecordBytes === fullRecordBytes + 16
    && readAscii4(tableBytes, recordDataOffset + fullRecordBytes) === "ITDX";
  if (
    !recordSizeBytes ||
    !fieldCount ||
    recordCount > capacity ||
    recordDataOffset > tableBytes.length ||
    (!compactEmpty && !indexed && storedRecordBytes !== fullRecordBytes)
  ) {
    throw new Error("Invalid or truncated table data");
  }

  const fields = new Map();
  for (let offset = TABLE_HEADER_SIZE; offset < recordDataOffset; offset += FIELD_DESCRIPTOR_SIZE) {
    const kind = readU32LE(tableBytes, offset);
    const bitOffset = readU32LE(tableBytes, offset + 4);
    const name = readAscii4(tableBytes, offset + 8);
    const sizeBits = readU32LE(tableBytes, offset + 12);
    if (!sizeBits || bitOffset + sizeBits > recordSizeBytes * 8 || fields.has(name)) {
      throw new Error("Invalid field descriptor for " + name);
    }
    fields.set(name, { kind, bitOffset, sizeBits });
  }

  return { recordDataOffset, recordSizeBytes, recordCount, fields };
}

function fieldReader({ kind, bitOffset, sizeBits }) {
  if (kind === 0 && bitOffset % 8 === 0 && sizeBits % 8 === 0) {
    const start = bitOffset / 8;
    const end = start + sizeBits / 8;
    return (record) => latin1Decoder.decode(record.subarray(start, end)).replace(/\u0000+$/g, "").trimEnd();
  }

  if ((kind === 2 || kind === 3) && sizeBits <= 32) {
    const firstByte = bitOffset >> 3;
    const shift = bitOffset & 7;
    const byteCount = Math.ceil((shift + sizeBits) / 8);
    const range = 2 ** sizeBits;
    return (record) => {
      let packed = 0;
      for (let i = byteCount - 1; i >= 0; i--) {
        packed = packed * 256 + record[firstByte + i];
      }
      const value = Math.floor(packed / 2 ** shift) % range;
      return kind === 2 && value >= range / 2 ? value - range : value;
    };
  }

  throw new Error("Unsupported field type");
}

export function decodeTableWithLayout(tableBytes, fieldNames) {
  const { recordCount, recordDataOffset, recordSizeBytes, fields } = readTableLayout(tableBytes);
  const readers = fieldNames.map((name) => {
    const field = fields.get(name);
    if (!field) throw new Error("Missing field " + name);
    return fieldReader(field);
  });

  const rows = [];
  for (let i = 0; i < recordCount; i++) {
    const start = recordDataOffset + i * recordSizeBytes;
    const record = tableBytes.subarray(start, start + recordSizeBytes);
    const row = {};
    for (let j = 0; j < fieldNames.length; j++) {
      row[fieldNames[j]] = readers[j](record);
    }
    rows.push(row);
  }
  return rows;
}
