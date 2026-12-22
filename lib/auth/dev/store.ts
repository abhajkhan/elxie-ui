import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  DEV_SESSION_MAX_AGE_SECONDS,
  isDevAuthEnabled,
  type AuthSessionPayload,
  type ClerkLikeUser,
} from "./config";

type StoredDevUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  passwordHash: string;
  createdAt: string;
};

type TokenPayload = {
  userId: string;
  sessionId: string;
  createdAt: string;
};

export type DevAuthStoreErrorCode = "DISABLED" | "DUPLICATE_EMAIL";

export class DevAuthStoreError extends Error {
  code: DevAuthStoreErrorCode;

  constructor(code: DevAuthStoreErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

function defaultStoreDir() {
  return path.join(process.cwd(), ".elxie-dev-auth");
}

function assertEnabled() {
  if (!isDevAuthEnabled()) {
    throw new DevAuthStoreError("DISABLED", "Development authentication is disabled outside dev/test.");
  }
}

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true, mode: 0o700 });
}

function usersPath(dir: string) {
  return path.join(dir, "users.json");
}

function secretPath(dir: string) {
  return path.join(dir, "secret");
}

function readSecret(dir: string): string {
  assertEnabled();
  const envSecret = process.env.ELXIE_DEV_AUTH_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;

  ensureDir(dir);
  const file = secretPath(dir);
  if (existsSync(file)) {
    const existing = readFileSync(file, "utf8").trim();
    if (existing.length >= 32) return existing;
  }
  const generated = randomBytes(32).toString("hex");
  writeFileSync(file, generated, { mode: 0o600 });
  return generated;
}

function readUsers(dir: string): StoredDevUser[] {
  assertEnabled();
  const file = usersPath(dir);
  if (!existsSync(file)) return [];
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    return Array.isArray(parsed) ? (parsed as StoredDevUser[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(dir: string, users: StoredDevUser[]) {
  assertEnabled();
  ensureDir(dir);
  const target = usersPath(dir);
  const temp = `${target}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(temp, JSON.stringify(users, null, 2), { mode: 0o600 });
  renameSync(temp, target);
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, "hex");
    const actual = scryptSync(password, salt, expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function toClerkLikeUser(user: StoredDevUser): ClerkLikeUser {
  const emailId = `idn_${user.id}`;
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || null;
  return {
    id: user.id,
    emailAddresses: [{ id: emailId, emailAddress: user.email }],
    primaryEmailAddressId: emailId,
    firstName: user.firstName || null,
    lastName: user.lastName || null,
    fullName,
    username: user.email.split("@")[0] ?? null,
    imageUrl: "",
  };
}

function signPayload(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

export function createDevUser(
  input: { email: string; password: string; firstName: string; lastName: string },
  storeDir = defaultStoreDir(),
): ClerkLikeUser {
  assertEnabled();
  const users = readUsers(storeDir);
  if (users.some(user => user.email === input.email)) {
    throw new DevAuthStoreError("DUPLICATE_EMAIL", "A test account with that email already exists. Log in instead.");
  }
  const created: StoredDevUser = {
    id: `dev_${randomUUID()}`,
    email: input.email,
    firstName: input.firstName,
    lastName: input.lastName,
    passwordHash: hashPassword(input.password),
    createdAt: new Date().toISOString(),
  };
  writeUsers(storeDir, [...users, created]);
  return toClerkLikeUser(created);
}

export function authenticateDevUser(
  input: { email: string; password: string },
  storeDir = defaultStoreDir(),
): ClerkLikeUser | null {
  assertEnabled();
  const users = readUsers(storeDir);
  const found = users.find(user => user.email === input.email);
  if (!found || !verifyPassword(input.password, found.passwordHash)) return null;
  return toClerkLikeUser(found);
}

export function findDevUserById(userId: string, storeDir = defaultStoreDir()): ClerkLikeUser | null {
  assertEnabled();
  const found = readUsers(storeDir).find(user => user.id === userId);
  return found ? toClerkLikeUser(found) : null;
}

export function createDevSessionToken(
  userId: string,
  storeDir = defaultStoreDir(),
): { token: string; session: AuthSessionPayload } {
  assertEnabled();
  const session: AuthSessionPayload = {
    id: `devsess_${randomUUID()}`,
    createdAt: new Date().toISOString(),
  };
  const payload: TokenPayload = {
    userId,
    sessionId: session.id,
    createdAt: session.createdAt,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signPayload(encoded, readSecret(storeDir));
  return { token: `${encoded}.${signature}`, session };
}

export function verifyDevSessionToken(
  token: string | undefined,
  storeDir = defaultStoreDir(),
): { userId: string; session: AuthSessionPayload } | null {
  if (!isDevAuthEnabled() || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;
  const expected = signPayload(encoded, readSecret(storeDir));
  const actualBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<TokenPayload>;
    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.sessionId !== "string" ||
      typeof parsed.createdAt !== "string" ||
      !parsed.userId.startsWith("dev_")
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      session: { id: parsed.sessionId, createdAt: parsed.createdAt },
    };
  } catch {
    return null;
  }
}

export function getDevSessionFromToken(
  token: string | undefined,
  storeDir = defaultStoreDir(),
): { user: ClerkLikeUser; session: AuthSessionPayload } | null {
  const verified = verifyDevSessionToken(token, storeDir);
  if (!verified) return null;
  const user = findDevUserById(verified.userId, storeDir);
  if (!user) return null;
  return { user, session: verified.session };
}

export function getDevSessionCookieOptions(maxAge = DEV_SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
    secure: false,
  };
}
