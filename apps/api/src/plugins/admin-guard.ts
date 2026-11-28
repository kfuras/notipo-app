import type { FastifyRequest, FastifyReply } from "fastify";

/**
 * Whether the request was routed to an admin handler. Uses the route pattern
 * Fastify matched, not the raw URL: the router decodes the path before
 * matching, so a check on `request.url` can disagree with where the request
 * actually lands.
 */
export function isAdminRoute(request: FastifyRequest): boolean {
  const route = request.routeOptions?.url ?? "";
  return route === "/api/admin" || route.startsWith("/api/admin/");
}

/** onRequest guard for admin routes, registered inside the admin plugin. */
export async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  if (!request.isAdmin) return reply.forbidden("Admin access required");
}
