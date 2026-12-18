import contract from "./contract/messages.json";

export const maxFrameBytes = contract.limits.maxAppToRobotFrameBytes;
type Fields = Record<string, Field | undefined>;
type Field = {
  type: string; fields?: Fields; items?: Field; enum?: string;
  min?: number; max?: number; minLen?: number; maxLen?: number;
  optional?: boolean; nullable?: boolean; minItems?: number;
};
type Operation = {
  name: string; type: string; from: string; data: Fields; res?: Fields; errors?: string[];
};
const operations = new Map<string, Operation>(contract.messages.map(m => [m.name, m]));
const enums: Record<string, string[]> = contract.enums;

export function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function matches(value: unknown, field: Field): boolean {
  if (value === undefined) return field.optional === true;
  if (value === null) return field.nullable === true;
  switch (field.type) {
    case "bool": return typeof value === "boolean";
    case "int": return typeof value === "number" && Number.isInteger(value)
      && value >= (field.min ?? -Infinity) && value <= (field.max ?? Infinity);
    case "string": return typeof value === "string" && value.length >= (field.minLen ?? 0)
      && value.length <= (field.maxLen ?? Infinity);
    case "enum": return typeof value === "string" && !!field.enum && enums[field.enum].includes(value);
    case "array": return Array.isArray(value) && value.length >= (field.minItems ?? 0)
      && value.every(item => field.items && matches(item, field.items));
    case "object": return !!field.fields && fieldsMatch(value, field.fields);
    default: return false;
  }
}

function fieldsMatch(value: unknown, fields: Fields) {
  return object(value) && Object.entries(fields).every(([key, field]) => field && matches(value[key], field));
}

export function validFrame(frame: unknown, from: "robot" | "app", responseTo?: string): boolean {
  if (!object(frame) || frame.v !== 1) return false;
  const response = frame.type === "res";
  const name = response ? responseTo : frame.name;
  const op = typeof name === "string" && operations.get(name);
  if (!op) return false;
  if (response || op.type === "cmd" || op.type === "query") {
    if (typeof frame.id !== "string" || !frame.id.length || frame.id.length > 64) return false;
  }
  if (!response) return op.from === from && frame.type === op.type && fieldsMatch(frame.data, op.data);
  if (from !== "robot" || !op.res) return false;
  if (frame.ok === true) return fieldsMatch(frame.data, op.res);
  const error = frame.error;
  return frame.ok === false && object(error) && typeof error.retryable === "boolean"
    && typeof error.code === "string" && !!op.errors?.includes(error.code);
}

export function encode(name: string, data: object, id?: string) {
  const frame = { v: 1, type: operations.get(name)?.type, id, name, data };
  if (!validFrame(frame, "app")) throw new Error(`Invalid ELXIE request for ${name}`);
  const json = JSON.stringify(frame);
  if (new TextEncoder().encode(json).length >= maxFrameBytes) throw new Error("ELXIE frame too large");
  return json;
}

// Bound memory even when a notification stream has no delimiter. Decode only
// complete lines so a multi-byte code point can span two GATT notifications.
export class LineReader {
  private bytes = new Uint8Array(maxFrameBytes);
  private length = 0;
  private decoder = new TextDecoder("utf-8", { fatal: true });

  push(chunk: DataView, emit: (line: string) => void) {
    for (let i = 0; i < chunk.byteLength; i++) {
      const byte = chunk.getUint8(i);
      if (byte !== 10) {
        if (this.length < maxFrameBytes) this.bytes[this.length++] = byte;
        continue;
      }
      const size = this.length;
      this.length = 0;
      if (!size || size >= maxFrameBytes) continue;
      let line;
      try { line = this.decoder.decode(this.bytes.subarray(0, size)); }
      catch { continue; }
      emit(line);
    }
  }
}
