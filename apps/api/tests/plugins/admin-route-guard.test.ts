import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import sensible from "@fastify/sensible";
import { isAdminRoute, requireAdmin } from "../../src/plugins/admin-guard.js";

// No database needed: a bare Fastify app with the same two pieces the real
// app uses — a global hook that decides isAdmin, and the admin plugin's own
// onRequest guard.
let app: FastifyInstance;
const seen: Record<string, boolean> = {};

describe("admin route guard", () => {
  beforeAll(async () => {
    app = Fastify();
    await app.register(sensible);
    app.decorateRequest("isAdmin", false);
    app.addHook("onRequest", async (request) => {
      seen[request.url] = isAdminRoute(request);
      request.isAdmin = request.headers["x-test-admin"] === "1";
    });
    await app.register(async (admin) => {
      admin.addHook("onRequest", requireAdmin);
      admin.get("/api/admin/tenants", async () => ({ ok: true }));
    });
    app.get("/api/posts", async () => ({ ok: true }));
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("classifies by the routed path", async () => {
    for (const url of ["/api/admin/tenants", "/api/%61dmin/tenants", "/api/admin/tenants?x=1"]) {
      await app.inject({ method: "GET", url, headers: { "x-test-admin": "1" } });
      expect(seen[url], url).toBe(true);
    }
    await app.inject({ method: "GET", url: "/api/posts" });
    expect(seen["/api/posts"]).toBe(false);
  });

  it("rejects non-admins on every spelling of an admin path", async () => {
    for (const url of ["/api/admin/tenants", "/api/%61dmin/tenants", "/api/admin%2Ftenants"]) {
      const res = await app.inject({ method: "GET", url });
      expect([403, 404], url).toContain(res.statusCode);
    }
  });

  it("lets admins through", async () => {
    const res = await app.inject({ method: "GET", url: "/api/admin/tenants", headers: { "x-test-admin": "1" } });
    expect(res.statusCode).toBe(200);
  });

  it("leaves other routes alone", async () => {
    const res = await app.inject({ method: "GET", url: "/api/posts" });
    expect(res.statusCode).toBe(200);
  });
});
