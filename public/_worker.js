const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const hash = async (s) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
const cipher = (x) =>
  typeof x === "string" && /^[a-zA-Z0-9_-]{40,95000}$/.test(x);
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) {
      const res = await env.ASSETS.fetch(req);
      const out = new Response(res.body, res);
      out.headers.set("Referrer-Policy", "no-referrer");
      out.headers.set(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      );
      out.headers.set("X-Content-Type-Options", "nosniff");
      return out;
    }
    const id = url.pathname.match(/^\/api\/([a-f0-9]{64})$/)?.[1];
    if (!id) return json({}, 404);
    if (req.headers.has("Origin") && req.headers.get("Origin") !== url.origin)
      return json({}, 403);
    const db = env.DB;
    const auth = req.headers
      .get("Authorization")
      ?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    const owner = auth && (await hash(auth));
    const now = Math.floor(Date.now() / 1000) - 30 * 86400;
    if (req.method === "GET") {
      const row = owner
        ? await db
            .prepare(
              "SELECT response,replied FROM shares WHERE id=? AND owner=? AND created>?",
            )
            .bind(id, owner, now)
            .first()
        : await db
            .prepare(
              "SELECT document, replied FROM shares WHERE id=? AND created>?",
            )
            .bind(id, now)
            .first();
      return row ? json(row) : json({}, 404);
    }
    if (req.method === "DELETE" && owner) {
      const r = await db
        .prepare("DELETE FROM shares WHERE id=? AND owner=?")
        .bind(id, owner)
        .run();
      return json({}, r.meta.changes ? 200 : 404);
    }
    if (!["PUT", "POST"].includes(req.method)) return json({}, 405);
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length") || 1e6) > 96000
    )
      return json({}, 413);
    const data = await req.json().catch(() => null);
    if (!cipher(data?.payload)) return json({}, 400);
    if (req.method === "PUT") {
      if (!owner) return json({}, 403);
      ctx.waitUntil(
        db
          .prepare(
            "DELETE FROM shares WHERE id IN (SELECT id FROM shares WHERE created<? LIMIT 100)",
          )
          .bind(now)
          .run(),
      );
      const r = await db
        .prepare(
          "INSERT OR IGNORE INTO shares(id,owner,document) VALUES(?,?,?)",
        )
        .bind(id, owner, data.payload)
        .run();
      return json({}, r.meta.changes ? 201 : 409);
    }
    const r = await db
      .prepare(
        "UPDATE shares SET response=?,replied=unixepoch() WHERE id=? AND response IS NULL AND created>?",
      )
      .bind(data.payload, id, now)
      .run();
    return json({}, r.meta.changes ? 200 : 409);
  },
};
