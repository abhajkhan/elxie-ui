export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const MIN_SIGNUP_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 128;
const MAX_NAME_LENGTH = 80;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

export function splitDisplayName(rawName: unknown, email: string): { firstName: string; lastName: string; fullName: string } | null {
  let cleaned = "";
  if (typeof rawName === "string") {
    cleaned = rawName.trim().replace(/\s+/g, " ");
  } else if (rawName !== undefined && rawName !== null) {
    return null;
  }
  if (cleaned.length > MAX_NAME_LENGTH) return null;
  if (!cleaned) {
    const localPart = email.split("@")[0]?.replace(/[._-]+/g, " ").trim() || "ELXIE tester";
    cleaned = localPart.slice(0, MAX_NAME_LENGTH);
  }
  const parts = cleaned.split(" ");
  return {
    firstName: parts[0] ?? cleaned,
    lastName: parts.slice(1).join(" "),
    fullName: cleaned,
  };
}

export function parseSignUpInput(body: unknown): ValidationResult<{
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}> {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Enter your email and password to create a test account." };
  }
  const record = body as Record<string, unknown>;
  const email = normalizeEmail(record.email);
  if (!email) {
    return { ok: false, error: "Enter a valid email address (for example, parent@test.local)." };
  }
  if (typeof record.password !== "string" || record.password.length < MIN_SIGNUP_PASSWORD_LENGTH) {
    return { ok: false, error: `Password must be at least ${MIN_SIGNUP_PASSWORD_LENGTH} characters.` };
  }
  if (record.password.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, error: `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.` };
  }
  const name = splitDisplayName(record.name, email);
  if (!name) {
    return { ok: false, error: `Name must be ${MAX_NAME_LENGTH} characters or fewer.` };
  }
  return {
    ok: true,
    data: {
      email,
      password: record.password,
      firstName: name.firstName,
      lastName: name.lastName,
    },
  };
}

export function parseSignInInput(body: unknown): ValidationResult<{
  email: string;
  password: string;
}> {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Enter your email and password to log in." };
  }
  const record = body as Record<string, unknown>;
  const email = normalizeEmail(record.email);
  if (!email) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (typeof record.password !== "string" || !record.password || record.password.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, error: "Enter your password." };
  }
  return {
    ok: true,
    data: { email, password: record.password },
  };
}
