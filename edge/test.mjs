import { test } from "node:test";
import assert from "node:assert/strict";
import edge from "./worker.mjs";
const env = {
  API_ORIGIN: "https://example.org",
  ORIGIN_SECRET: "secret",
  TELEGRAM_WEBHOOK_SECRET: "bot-test",
};
const hook = "https://worker.example/api/webhook/telegram";
const update = { update_id: 45, message: { text: "/help" } };
function request(secret = "bot-test", data = update) {
  return new Request(hook, {
    method: "POST",
    headers: { "X-Telegram-Bot-Api-Secret-Token": secret },
    body: JSON.stringify(data),
  });
}
test("reject unauthenticated, missing and malformed payloads", async () => {
  assert.equal((await edge.fetch(request("wrong"), env)).status, 403);
  assert.equal((await edge.fetch(request("bot-test", {}), env)).status, 400);
  assert.equal(
    (await edge.fetch(request(), { ...env, TELEGRAM_WEBHOOK_SECRET: "" }))
      .status,
    403,
  );
});
test("ack only after durable enqueue", async () => {
  const items = [];
  assert.equal(
    (
      await edge.fetch(request(), {
        ...env,
        TELEGRAM: { send: async (data) => items.push(data) },
      })
    ).status,
    200,
  );
  assert.deepEqual(items, [update]);
  assert.equal(
    (
      await edge.fetch(request(), {
        ...env,
        TELEGRAM: {
          send: async () => {
            throw Error();
          },
        },
      })
    ).status,
    503,
  );
});
test("origin failure is retried and successful delivery acknowledged", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, env.API_ORIGIN + "/api/webhook/telegram");
    assert.equal(opts.headers.get("X-Intake-Origin"), env.ORIGIN_SECRET);
    assert.deepEqual(JSON.parse(opts.body), update);
    return new Response("", { status: ++calls === 1 ? 503 : 200 });
  });
  const events = [];
  const message = {
    body: update,
    attempts: 1,
    ack() {
      events.push("ack");
    },
    retry(opts) {
      events.push(opts.delaySeconds);
    },
  };
  await edge.queue({ messages: [message] }, env);
  await edge.queue({ messages: [message] }, env);
  assert.deepEqual(events, [10, "ack"]);
});
test("untrusted headers stripped, auth and query preserved, private results", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "https://example.org/api/leads?limit=5");
    assert.equal(opts.headers.get("x-forwarded-for"), "127.0.0.1");
    assert.equal(opts.headers.get("authorization"), "Bearer example");
    assert.equal(opts.headers.get("x-intake-origin"), "secret");
    return new Response("hello");
  });
  const res = await edge.fetch(
    new Request("https://worker.example/api/leads?limit=5", {
      headers: {
        "x-forwarded-for": "bad",
        authorization: "Bearer example",
        "x-intake-origin": "bad",
      },
    }),
    env,
  );
  assert.match(res.headers.get("cache-control"), /no-store/);
  assert.equal(await res.text(), "hello");
});
test("deep links preserve numeric lead ID", async () => {
  const res = await edge.fetch(
    new Request("https://worker.example/admin/leads/87"),
    env,
  );
  assert.equal(
    res.headers.get("location"),
    "https://worker.example/admin/leads/view?id=87",
  );
});
