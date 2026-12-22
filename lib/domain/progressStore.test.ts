import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { clearAllLocalProgress, getInitialProgressMap, readLocalProgress, subscribeProgress, writeLocalProgress } from "./progressStore";
import { useLocalProgress, useLocalProgressSummaries } from "../hooks/useLocalProgress";

test("saved and cleared progress notifies this tab, filters other-tab events, and unsubscribes", () => {
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
  const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const events = new EventTarget();
  const values = new Map<string, string>();
  const storage: Storage = {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => { values.delete(key); },
    setItem: (key, value) => { values.set(key, value); },
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: events });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  let unsubscribe = () => {};
  try {
    let changes = 0;
    unsubscribe = subscribeProgress(() => { changes++; });
    const progress = getInitialProgressMap("color-quest");
    progress[1] = { ...progress[1], bestScore: 1, stars: 3, attempts: 1 };
    writeLocalProgress("color-quest", progress);
    assert.equal(changes, 1);
    assert.equal(readLocalProgress("color-quest")[1].stars, 3);
    assert.equal(readLocalProgress("color-quest")[2].unlocked, true);

    function storageEvent(key: string | null) {
      const event = new Event("storage");
      Object.defineProperty(event, "key", { value: key });
      events.dispatchEvent(event);
    }
    storageEvent("unrelated");
    assert.equal(changes, 1);
    storageEvent("robotoy_progress_color_quest_v1");
    storageEvent(null); // Another tab cleared localStorage.
    assert.equal(changes, 3);

    clearAllLocalProgress();
    assert.equal(changes, 4);
    assert.equal(readLocalProgress("color-quest")[1].stars, 0);
    unsubscribe();
    writeLocalProgress("color-quest", progress);
    storageEvent(null);
    assert.equal(changes, 4);
  } finally {
    unsubscribe();
    if (windowDescriptor) Object.defineProperty(globalThis, "window", windowDescriptor);
    else Reflect.deleteProperty(globalThis, "window");
    if (storageDescriptor) Object.defineProperty(globalThis, "localStorage", storageDescriptor);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});

test("progress hooks render a stable empty server snapshot without browser APIs", () => {
  function Progress() {
    return createElement("output", null, JSON.stringify({
      levels: useLocalProgress("color-quest"),
      summaries: useLocalProgressSummaries(),
    }));
  }
  assert.equal(renderToString(createElement(Progress)),
    "<output>{&quot;levels&quot;:{},&quot;summaries&quot;:{}}</output>");
});
