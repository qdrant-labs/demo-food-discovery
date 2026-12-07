// Request validation for POST /api/search. No network, no credentials.
//
//   node test/validate.mjs
import assert from "node:assert/strict";

const { default: handler, parseRequest } = await import("../frontend/api/search.ts");

const ok = (body) => assert.equal(typeof parseRequest(body), "object", JSON.stringify(body));
const bad = (body) => assert.equal(typeof parseRequest(body), "string", JSON.stringify(body));

// What the frontend sends.
ok({});
ok({ positive: [], negative: [], queries: [], strategy: "best_score", limit: 12 });
ok({ positive: [1, 42], negative: [7], queries: ["spicy ramen"], location: null });
ok({ positive: ["0d2a1c9e-8f4b-4c3a-9b1e-2f6d7a8b9c0d"] });
ok({ queries: ["soup"], location: { latitude: 60.17, longitude: 24.94, radius_km: 10 } });
assert.deepEqual(parseRequest({ queries: ["  ", "sushi"] }).queries, ["sushi"]);
assert.equal(parseRequest({ limit: 100000 }).limit, 100);

// Ids: integers or UUIDs only, at most 20.
bad({ positive: "1" });
bad({ positive: ["1"] });
bad({ positive: [1.5] });
bad({ positive: [-1] });
bad({ negative: [{ text: "x", model: "y" }] });
bad({ negative: [[0.1, 0.2]] });
bad({ positive: Array.from({ length: 21 }, (_, i) => i) });
ok({ positive: Array.from({ length: 20 }, (_, i) => i) });

// Queries: at most 5 strings of at most 200 characters.
bad({ queries: "sushi" });
bad({ queries: [1] });
bad({ queries: ["x".repeat(201)] });
bad({ queries: Array(6).fill("sushi") });
ok({ queries: Array(5).fill("x".repeat(200)) });

// Location and body shape.
bad({ location: { latitude: "60", longitude: 24, radius_km: 10 } });
bad({ location: { latitude: 60, longitude: 24 } });
bad([]);
bad(null);

// The handler answers 400 before any upstream call.
const call = async (req) => {
  const out = {};
  await handler(req, { status(c) { out.code = c; return this; }, json(b) { out.body = b; } });
  return out;
};
assert.equal((await call({ method: "POST", body: "{not json" })).code, 400);
assert.equal((await call({ method: "POST", body: { positive: [{}] } })).code, 400);
assert.equal((await call({ method: "GET" })).code, 405);

console.log("ok");
