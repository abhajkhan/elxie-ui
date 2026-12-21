import contract from "@elxie/product-contract/messages.json";

export const maxFrameBytes = contract.limits.maxAppToRobotFrameBytes;
type Fields = Record<string, Field | undefined>;
type Field = {
  type: string; fields?: Fields; items?: Field; enum?: string;
  min?: number; max?: number; minLen?: number; maxLen?: number;
  optional?: boolean; nullable?: boolean; minItems?: number; maxItems?: number;
  format?: string; const?: boolean;
};
type Operation = {
  name: string; type: string; from: string; data: Fields; res?: Fields; errors?: string[];
};
const operations = new Map<string, Operation>(contract.messages.map(m => [m.name, m]));
const enums: Record<string, string[]> = contract.enums;
const maxUint64 = BigInt("18446744073709551615");
const utf8 = new TextEncoder();

/** The wire budget counts the terminating LF as well as the JSON bytes. */
export function fitsFrame(line: string) {
  return utf8.encode(line).byteLength < maxFrameBytes;
}

export function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function matches(value: unknown, field: Field): boolean {
  if (value === undefined) return field.optional === true;
  if (value === null) return field.nullable === true;
  if (field.const !== undefined && value !== field.const) return false;
  switch (field.type) {
    case "bool": return typeof value === "boolean";
    case "int": return typeof value === "number" && Number.isInteger(value)
      && value >= (field.min ?? -Infinity) && value <= (field.max ?? Infinity);
    case "string": return typeof value === "string" && value.length >= (field.minLen ?? 0)
      && value.length <= (field.maxLen ?? Infinity)
      && (field.format !== "uint64" || (/^(0|[1-9][0-9]{0,19})$/.test(value) && BigInt(value) <= maxUint64));
    case "enum": return typeof value === "string" && !!field.enum && enums[field.enum].includes(value);
    case "array": return Array.isArray(value) && value.length >= (field.minItems ?? 0)
      && value.length <= (field.maxItems ?? Infinity)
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
  if (frame.ok === true) {
    // The fixture marker belongs to the separate fixture contract. Preserve it in
    // the received frame so the client can enforce its development-only gate.
    if (name === "device.hello" && object(frame.data) && Array.isArray(frame.data.capabilities)) {
      return fieldsMatch({ ...frame.data, capabilities: frame.data.capabilities.filter(cap => cap !== "sync.fixture.v1") }, op.res);
    }
    return fieldsMatch(frame.data, op.res);
  }
  const error = frame.error;
  return frame.ok === false && object(error) && typeof error.retryable === "boolean"
    && typeof error.code === "string"
    && (error.code === "INVALID_MESSAGE" || error.code === "UNKNOWN_COMMAND" || !!op.errors?.includes(error.code));
}

export function encode(name: string, data: object, id?: string) {
  const type = operations.get(name)?.type;
  if ((type === "stream") !== (id === undefined)) throw new Error(`Invalid ELXIE request for ${name}`);
  const frame = { v: 1, type, id, name, data };
  if (!validFrame(frame, "app")) throw new Error(`Invalid ELXIE request for ${name}`);
  const json = JSON.stringify(frame);
  if (!fitsFrame(json)) throw new Error("ELXIE frame too large");
  return json;
}
