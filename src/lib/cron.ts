import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * Routes /api/cron/* : appelées par pg_cron (pg_net) ou Vercel Cron avec « Authorization: Bearer <CRON_SECRET> ».
 */
export function isCronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export const unauthorized = () => Response.json({ error: "Non autorisé" }, { status: 401 });
