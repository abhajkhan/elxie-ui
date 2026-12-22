import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DEV_SESSION_MAX_AGE_SECONDS, isDevAuthEnabled } from "./config";
import { parseSignInInput, parseSignUpInput } from "./validation";
import {
  authenticateDevUser,
  createDevSessionToken,
  createDevUser,
  DevAuthStoreError,
  getDevSessionCookieOptions,
  getDevSessionFromToken,
  verifyDevSessionToken,
} from "./store";

function withTempStore(run: (dir: string) => void) {
  const previous = process.env.NODE_ENV;
  (process.env as Record<string, string | undefined>).NODE_ENV = "test";
  const dir = mkdtempSync(path.join(tmpdir(), "elxie-dev-auth-test-"));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    (process.env as Record<string, string | undefined>).NODE_ENV = previous;
  }
}

test("isDevAuthEnabled allows development and test only", () => {
  assert.equal(isDevAuthEnabled("development"), true);
  assert.equal(isDevAuthEnabled("test"), true);
  assert.equal(isDevAuthEnabled("production"), false);
  assert.equal(isDevAuthEnabled(undefined), false);
});

test("sign-up and sign-in validation accept non-gmail test addresses and reject invalid input", () => {
  const signup = parseSignUpInput({ email: "  QA.Parent@Local.Test ", password: "secret", name: "QA Parent" });
  assert.equal(signup.ok, true);
  if (signup.ok) {
    assert.equal(signup.data.email, "qa.parent@local.test");
    assert.equal(signup.data.firstName, "QA");
    assert.equal(signup.data.lastName, "Parent");
  }

  const unnamed = parseSignUpInput({ email: "tester@elxie.dev", password: "password123" });
  assert.equal(unnamed.ok, true);
  if (unnamed.ok) {
    assert.equal(unnamed.data.firstName, "tester");
  }

  assert.equal(parseSignUpInput({ email: "not-an-email", password: "secret" }).ok, false);
  assert.equal(parseSignUpInput({ email: "ok@test.local", password: "123" }).ok, false);
  assert.equal(parseSignInInput({ email: "ok@test.local", password: "" }).ok, false);
});

test("dev auth store returns Clerk-shaped users, rejects duplicates, verifies passwords, and signs persistent sessions", () => {
  withTempStore(dir => {
    const user = createDevUser(
      { email: "parent@test.local", password: "test-password", firstName: "Test", lastName: "Parent" },
      dir,
    );
    assert.ok(user.id.startsWith("dev_"));
    assert.equal(user.fullName, "Test Parent");
    assert.equal(user.firstName, "Test");
    assert.equal(user.lastName, "Parent");
    assert.equal(user.emailAddresses[0]?.id, user.primaryEmailAddressId);
    assert.equal(user.emailAddresses[0]?.emailAddress, "parent@test.local");

    assert.throws(
      () => createDevUser(
        { email: "parent@test.local", password: "other-password", firstName: "Dup", lastName: "" },
        dir,
      ),
      (err: unknown) => err instanceof DevAuthStoreError && err.code === "DUPLICATE_EMAIL",
    );

    assert.equal(authenticateDevUser({ email: "parent@test.local", password: "wrong" }, dir), null);
    assert.equal(authenticateDevUser({ email: "missing@test.local", password: "test-password" }, dir), null);
    const signedIn = authenticateDevUser({ email: "parent@test.local", password: "test-password" }, dir);
    assert.equal(signedIn?.id, user.id);

    const { token, session } = createDevSessionToken(user.id, dir);
    const verified = verifyDevSessionToken(token, dir);
    assert.equal(verified?.userId, user.id);
    assert.equal(verified?.session.id, session.id);

    const resolved = getDevSessionFromToken(token, dir);
    assert.equal(resolved?.user.emailAddresses[0]?.emailAddress, "parent@test.local");
    assert.equal(resolved?.user.primaryEmailAddressId, resolved?.user.emailAddresses[0]?.id);

    assert.equal(verifyDevSessionToken(token + "tamper", dir), null);

    const cookieOpts = getDevSessionCookieOptions();
    assert.equal(cookieOpts.httpOnly, true);
    assert.equal(cookieOpts.maxAge, DEV_SESSION_MAX_AGE_SECONDS);
    assert.ok(cookieOpts.maxAge >= 60 * 60 * 24 * 30);
    assert.equal(getDevSessionCookieOptions(0).maxAge, 0);
  });
});

test("dev auth store and token verification strictly refuse production mode", () => {
  const previous = process.env.NODE_ENV;
  const dir = mkdtempSync(path.join(tmpdir(), "elxie-dev-auth-prod-"));
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "test";
    const user = createDevUser(
      { email: "prodcheck@test.local", password: "test-password", firstName: "Prod", lastName: "Check" },
      dir,
    );
    const { token } = createDevSessionToken(user.id, dir);

    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    assert.equal(verifyDevSessionToken(token, dir), null);
    assert.equal(getDevSessionFromToken(token, dir), null);
    assert.throws(
      () => createDevUser(
        { email: "blocked@test.local", password: "test-password", firstName: "No", lastName: "" },
        dir,
      ),
      (err: unknown) => err instanceof DevAuthStoreError && err.code === "DISABLED",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
    (process.env as Record<string, string | undefined>).NODE_ENV = previous;
  }
});
