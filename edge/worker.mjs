const hook = "/api/webhook/telegram";
const json = (message, status) =>
  Response.json({ detail: message }, { status });
const digest = (s) =>
  crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
async function matches(a, b) {
  if (!a || !b) return false;
  const left = new Uint8Array(await digest(a)),
    right = new Uint8Array(await digest(b));
  return left.reduce((acc, x, i) => acc | (x ^ right[i]), 0) === 0;
}

async function origin(env, path, init) {
  const base = new URL(env.API_ORIGIN);
  const local = ["127.0.0.1", "localhost"].includes(base.hostname);
  if (
    (base.protocol !== "https:" && !local) ||
    !env.ORIGIN_SECRET ||
    base.username ||
    base.password
  )
    throw Error("Origin configuration");
  const headers = new Headers(init.headers);
  headers.set("X-Intake-Origin", env.ORIGIN_SECRET);
  const res = await fetch(base.origin + path, {
    ...init,
    headers,
    redirect: "manual",
  });
  if (res.status >= 300 && res.status < 400)
    return json("Unexpected API redirect", 502);
  return res;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url),
      path = url.pathname;
    if (/^\/admin\/leads\/\d+\/?$/.test(path)) {
      return Response.redirect(
        url.origin + "/admin/leads/view?id=" + path.split("/")[3],
        302,
      );
    }
    if (path === hook) {
      if (req.method !== "POST") return json("Method not allowed", 405);
      if (
        !(await matches(
          req.headers.get("X-Telegram-Bot-Api-Secret-Token"),
          env.TELEGRAM_WEBHOOK_SECRET,
        ))
      )
        return json("Forbidden", 403);
      if (!env.API_ORIGIN || !env.ORIGIN_SECRET)
        return json("Not configured", 503);
      const update = await req.json().catch(() => null);
      if (!Number.isSafeInteger(update?.update_id))
        return json("Invalid update", 400);
      try {
        await env.TELEGRAM.send(update);
      } catch {
        return json("Queue unavailable", 503);
      }
      return Response.json({ ok: true });
    }
    if (
      path.startsWith("/api/") ||
      path === "/health/live" ||
      path === "/health/ready"
    ) {
      if (
        path.toLowerCase().includes("/webhook") ||
        path.includes("%") ||
        path.includes("//")
      )
        return json("Invalid path", 400);
      const headers = new Headers();
      for (const key of [
        "content-type",
        "accept",
        "authorization",
        "x-workspace-slug",
        "x-request-id",
      ]) {
        if (req.headers.has(key)) headers.set(key, req.headers.get(key));
      }
      headers.set(
        "X-Forwarded-For",
        req.headers.get("cf-connecting-ip") || "127.0.0.1",
      );
      try {
        const res = await origin(env, path + url.search, {
          method: req.method,
          headers,
          body: req.body,
        });
        const out = new Response(res.body, res);
        out.headers.set("Cache-Control", "private, no-store");
        return out;
      } catch {
        return json("Service temporarily unavailable", 503);
      }
    }
    return env.ASSETS.fetch(req);
  },
  async queue(batch, env) {
    for (const msg of batch.messages) {
      try {
        const res = await origin(env, hook, {
          method: "POST",
          body: JSON.stringify(msg.body),
          headers: {
            "content-type": "application/json",
            "X-Telegram-Bot-Api-Secret-Token": env.TELEGRAM_WEBHOOK_SECRET,
          },
        });
        if (!res.ok) throw Error("Delivery failed");
        msg.ack();
      } catch {
        msg.retry({
          delaySeconds: Math.min(300, 5 * 2 ** Math.min(msg.attempts, 6)),
        });
      }
    }
  },
  async scheduled(event, env) {
    const res = await origin(env, "/internal/maintenance", { method: "POST" });
    if (!res.ok) throw Error("Scheduled maintenance failed: " + res.status);
  },
};
