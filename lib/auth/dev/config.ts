export const DEV_AUTH_COOKIE_NAME = "elxie_dev_session";
export const DEV_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export function isDevAuthEnabled(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return nodeEnv === "development" || nodeEnv === "test";
}

export type ClerkEmailAddress = {
  id: string;
  emailAddress: string;
};

export type ClerkLikeUser = {
  id: string;
  emailAddresses: ClerkEmailAddress[];
  primaryEmailAddressId: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string | null;
  username: string | null;
  imageUrl: string;
};

export type ClerkLikeSession = {
  id: string;
  createdAt: Date;
};

export type AuthSessionPayload = {
  id: string;
  createdAt: string;
};

export type DevSignInInput = {
  email: string;
  password: string;
};

export type DevSignUpInput = {
  name?: string;
  email: string;
  password: string;
};

export type AuthActionResult =
  | { ok: true }
  | { ok: false; error: string };
