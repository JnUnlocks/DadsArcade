/** Runs the crew's real SQL, from the real schema, on Node's own SQLite. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import { handleCrew, isToday, MAX_MEMBERS, shiftDay, type CrewView } from "./crew.ts";

/** Just enough of D1 for crew.ts. */
function fakeD1() {
  const db = new DatabaseSync(":memory:");
  const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
  db.exec(schema);
  db.exec(schema); // every deploy runs it again
  const prepare = (sql: string) => {
    let args: (string | number)[] = [];
    // SQLite's ?1 parameters are named, to Node.
    const named = () => Object.fromEntries(args.map((value, i) => [`?${i + 1}`, value]).filter(([name]) => sql.includes(name as string)));
    const statement = {
      bind: (...values: (string | number)[]) => ((args = values), statement),
      run: async () => db.prepare(sql).run(named()),
      all: async () => ({ results: db.prepare(sql).all(named()) }),
      first: async () => db.prepare(sql).get(named()) ?? null,
    };
    return statement;
  };
  const batch = async (statements: { run(): Promise<unknown> }[]) => {
    for (const statement of statements) await statement.run();
  };
  return { raw: db, d1: { prepare, batch } as unknown as D1Database };
}

const noon = (day: string) => Date.parse(`${day}T17:00:00Z`);

async function setup(...others: string[]) {
  const { raw, d1 } = fakeD1();
  const call = async (action: string, input: Record<string, unknown>, day = "2026-12-24", method = "POST") =>
    handleCrew(d1, method, action, { day, ...input }, noon(day));
  const crewOf = (reply: Awaited<ReturnType<typeof call>>): CrewView => {
    assert.ok("crew" in reply.body, JSON.stringify(reply));
    return reply.body.crew;
  };
  const { code } = crewOf(await call("", { initials: "jgb" }));
  for (const initials of others) assert.equal((await call("join", { code, initials })).status, 200);
  const play = async (day: string, ...who: string[]) => {
    let crew: CrewView | null = null;
    for (const initials of who) crew = crewOf(await call("day", { code, initials }, day));
    return crew!;
  };
  const look = async (day: string) => crewOf(await call("", { code }, day, "GET"));
  return { raw, call, crewOf, code, play, look };
}

describe("family crew", () => {
  it("starts with one person and a code that can be read aloud", async () => {
    const { code, look } = await setup();
    assert.match(code, /^[2-9A-HJKMNP-Z]{8}$/);
    assert.deepEqual((await look("2026-12-24")).members, [{ initials: "JGB", days: [] }]);
  });

  it("counts a day once two have played, and only once", async () => {
    const { play } = await setup("RRN", "NAT");
    assert.deepEqual([(await play("2026-12-24", "JGB", "JGB")).streak, (await play("2026-12-24", "JGB")).safe], [0, false]);
    const crew = await play("2026-12-24", "RRN", "NAT", "RRN");
    assert.deepEqual([crew.streak, crew.safe, crew.best], [1, true, 1]);
  });

  it("grows day by day, survives until tomorrow ends, then starts over", async () => {
    const { play, look } = await setup("RRN");
    for (const day of ["2026-12-24", "2026-12-25", "2026-12-26"]) await play(day, "JGB", "RRN");
    assert.equal((await look("2026-12-27")).streak, 3);
    assert.equal((await look("2026-12-27")).safe, false);
    assert.equal((await look("2026-12-28")).streak, 0);
    const back = await play("2026-12-28", "RRN", "JGB");
    assert.deepEqual([back.streak, back.best], [1, 3]);
  });

  it("isn't rewound by a phone still on yesterday", async () => {
    const { play, call, code, look } = await setup("RRN");
    await play("2026-12-24", "JGB", "RRN");
    await play("2026-12-25", "JGB", "RRN");
    await call("day", { code, initials: "JGB", day: "2026-12-24" }, "2026-12-25");
    assert.equal((await look("2026-12-25")).streak, 2);
  });

  it("asks when the initials are already there, and lets the same person back in", async () => {
    const { call, code, look } = await setup("RRN");
    assert.equal((await call("join", { code, initials: "RRN" })).status, 409);
    assert.equal((await call("join", { code: `${code.slice(0, 4)}-${code.slice(4).toLowerCase()}`, initials: "RRN", same: true })).status, 200);
    assert.equal((await look("2026-12-24")).members.length, 2);
  });

  it("takes only members' days, only today's, and only so many members", async () => {
    const { call, code, look, raw } = await setup();
    await call("day", { code, initials: "XYZ" });
    assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM crew_days").get()!.n, 0);
    assert.equal((await call("day", { code, initials: "JGB", day: "2026-11-01" })).status, 400);
    assert.equal((await call("join", { code: "AAAABBBB", initials: "RRN" })).status, 404);
    for (let i = 1; i < MAX_MEMBERS; i += 1) assert.equal((await call("join", { code, initials: `A${i}` })).status, 200);
    assert.equal((await call("join", { code, initials: "ZZZ" })).status, 409);
    assert.equal((await look("2026-12-24")).members.length, MAX_MEMBERS);
  });

  it("forgets whoever leaves, and the crew with the last of them", async () => {
    const { call, code, play, raw } = await setup("RRN");
    await play("2026-12-24", "JGB", "RRN");
    await call("leave", { code, initials: "JGB" });
    assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM crew_days").get()!.n, 1);
    await call("leave", { code, initials: "RRN" });
    for (const table of ["crews", "crew_members", "crew_days"]) assert.equal(raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()!.n, 0);
  });

  it("knows its dates", () => {
    assert.equal(shiftDay("2027-01-01", -1), "2026-12-31");
    assert.ok(isToday("2026-12-25", noon("2026-12-24")));
    assert.ok(!isToday("2026-12-27", noon("2026-12-24")));
    assert.ok(!isToday("2026-02-30", Date.parse("2026-03-02T00:00:00Z")));
    assert.ok(!isToday("yesterday", 0));
  });
});
