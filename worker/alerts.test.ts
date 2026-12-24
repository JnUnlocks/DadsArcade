import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

import { ALERT_GAP_MS, dueForAlert, handleAlerts, sendNoteAlerts } from "./alerts.ts";
import { bytesToB64url } from "./push.ts";

const NOW = Date.parse("2026-12-24T18:00:00Z");
const PHONE = "https://web.push.apple.com/abc";
const LAPTOP = "https://fcm.googleapis.com/fcm/send/xyz";

/** Just enough of D1 over node's own SQLite, with the real schema. */
function database(): { db: D1Database; raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  raw.exec(readFileSync(new URL("schema.sql", import.meta.url), "utf8"));
  const statement = (sql: string, args: unknown[] = []) => {
    const run = () => raw.prepare(sql);
    const named = Object.fromEntries(args.map((value, i) => [`?${i + 1}`, value])) as Record<string, string | number>;
    const has = args.length > 0;
    return {
      bind: (...next: unknown[]) => statement(sql, next),
      all: async () => ({ results: has ? run().all(named) : run().all() }),
      first: async () => (has ? run().get(named) : run().get()) ?? null,
      run: async () => (has ? run().run(named) : run().run()),
    };
  };
  return { db: { prepare: (sql: string) => statement(sql) } as unknown as D1Database, raw };
}

async function testKeys() {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"])) as CryptoKeyPair;
  const publicKey = bytesToB64url((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  const { d } = (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey;
  return { publicKey, privateKey: d!, subject: "https://example.test" };
}

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Stand in for the push services: records who was pushed, answers `status`. */
function pushService(status = 201): { sent: string[]; answer: (next: number) => void } {
  const sent: string[] = [];
  let code = status;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    assert.equal(init.body, undefined, "a push must never carry the note");
    sent.push(String(url));
    return new Response(null, { status: code });
  }) as typeof fetch;
  return { sent, answer: (next) => (code = next) };
}

function note(raw: DatabaseSync, at: number): void {
  raw
    .prepare("INSERT INTO feedback (device_id, initials, message, context, created_at) VALUES ('device-1', 'ABC', 'hi', null, ?)")
    .run(at);
}

describe("dueForAlert", () => {
  const row = { endpoint: PHONE, alertedAt: NOW };
  it("only for a note newer than the last alert, and not inside the quiet gap", () => {
    assert.equal(dueForAlert(row, null, NOW + ALERT_GAP_MS), false);
    assert.equal(dueForAlert(row, NOW - 1, NOW + ALERT_GAP_MS), false);
    assert.equal(dueForAlert(row, NOW + 1, NOW + 2), false);
    assert.equal(dueForAlert(row, NOW + 1, NOW + ALERT_GAP_MS), true);
  });
});

describe("feedback alerts", () => {
  it("alert at once, once for a burst, and catch up on the hour", async () => {
    const { db, raw } = database();
    const keys = await testKeys();
    const { sent } = pushService();
    note(raw, NOW - 3 * ALERT_GAP_MS); // An old note, from before signing up.
    assert.equal((await handleAlerts(db, keys, "POST", "", { endpoint: PHONE }, NOW)).status, 200);
    await sendNoteAlerts(db, keys, NOW);
    assert.deepEqual(sent, [], "nothing new yet");

    note(raw, NOW + 1000);
    await sendNoteAlerts(db, keys, NOW + 1000);
    assert.equal(sent.length, 1, "straight away");

    note(raw, NOW + 60_000);
    await sendNoteAlerts(db, keys, NOW + 60_000);
    assert.equal(sent.length, 1, "a burst stays one alert");

    await sendNoteAlerts(db, keys, NOW + 3_600_000);
    assert.equal(sent.length, 2, "the hourly run picks up the rest");
    await sendNoteAlerts(db, keys, NOW + 7_200_000);
    assert.equal(sent.length, 2, "and doesn't repeat itself");
  });

  it("try again later when refused, and forget a phone that's gone", async () => {
    const { db, raw } = database();
    const keys = await testKeys();
    const service = pushService(500);
    await handleAlerts(db, keys, "POST", "", { endpoint: PHONE }, NOW);
    note(raw, NOW + 1);
    await sendNoteAlerts(db, keys, NOW + 1);
    service.answer(410);
    await sendNoteAlerts(db, keys, NOW + 3_600_000);
    assert.equal(service.sent.length, 2);
    assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM note_alerts").get()!.n, 0);
  });

  it("go to each phone signed up, and stop when turned off", async () => {
    const { db, raw } = database();
    const keys = await testKeys();
    const { sent } = pushService();
    for (const endpoint of [PHONE, LAPTOP, PHONE]) await handleAlerts(db, keys, "POST", "", { endpoint }, NOW);
    await handleAlerts(db, keys, "DELETE", "", { endpoint: LAPTOP }, NOW);
    note(raw, NOW + 1);
    await sendNoteAlerts(db, keys, NOW + 1);
    assert.deepEqual(sent, [PHONE]);
  });

  it("send a test only to a real push service", async () => {
    const { db } = database();
    const keys = await testKeys();
    const { sent } = pushService();
    assert.equal((await handleAlerts(db, keys, "POST", "test", { endpoint: "https://example.com/x" }, NOW)).status, 400);
    assert.equal((await handleAlerts(db, keys, "POST", "test", { endpoint: PHONE }, NOW)).status, 200);
    assert.deepEqual(sent, [PHONE]);
    assert.equal((await handleAlerts(db, null, "POST", "", { endpoint: PHONE }, NOW)).status, 404);
  });

  it("never break a note when the table isn't there yet", async () => {
    const { db, raw } = database();
    raw.exec("DROP TABLE note_alerts");
    const error = console.error;
    console.error = () => undefined;
    try {
      await sendNoteAlerts(db, await testKeys(), NOW);
    } finally {
      console.error = error;
    }
  });
});
