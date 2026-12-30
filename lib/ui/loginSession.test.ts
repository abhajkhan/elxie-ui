import test from "node:test";
import assert from "node:assert/strict";
import { loginAction } from "./loginSession";

const now = Date.now();
const previous = { id: "sess_previous", createdAt: new Date(now - 3600_000) };
const fresh = { id: "sess_new", createdAt: new Date(now) };

test("a restored session stays signed in across refresh, restart, new tab and new build", () => {
  for (const path of ["/", "/settings", "/sign-in", "/welcome"]) {
    assert.equal(loginAction(null, previous, path, now), "resume");
    assert.equal(loginAction(previous.id, previous, path, now), "resume");
  }
  assert.equal(loginAction("sess_other", previous, "/", now), "resume");
  assert.equal(loginAction(previous.id, null, "/welcome", now), "clear");
});

test("opening signup with an approved account starts fresh", () => {
  assert.equal(loginAction(previous.id, previous, "/sign-up", now), "signOut");
});

test("login and verification can finish across redirects without accepting old accounts", () => {
  for (const path of ["/sign-up", "/sign-up/verify", "/sign-in"]) {
    assert.equal(loginAction(null, null, path, now), "begin");
  }
  const pending = "pending:" + (now - 10_000);
  assert.equal(loginAction(pending, fresh, "/sign-up", now), "finish");
  assert.equal(loginAction(pending, fresh, "/", now), "accept");
  assert.equal(loginAction(pending, fresh, "/sign-up/verify", now), "finish");
  assert.equal(loginAction(pending, previous, "/", now), "resume");
  assert.equal(loginAction(pending, fresh, "/", now + 1800_000), "resume");
  assert.equal(loginAction(pending, null, "/welcome", now), "clear");
});

test("signup and returning login each reach the greeting trigger once per fresh session", () => {
  for (const path of ["/sign-up/verify", "/sign-in"]) {
    const pending = "pending:" + (now - 5000);
    assert.equal(loginAction(pending, fresh, path, now), "finish");
    assert.equal(loginAction(pending, fresh, "/", now), "accept");
    for (const destination of ["/", "/adventure", "/"]) {
      assert.equal(loginAction(fresh.id, fresh, destination, now), "resume");
    }
  }
});
