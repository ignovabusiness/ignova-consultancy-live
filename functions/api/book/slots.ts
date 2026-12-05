import { handleSlots, type Env } from "../../_lib/booking.ts";

/** GET /api/book/slots?from=YYYY-MM-DD on Cloudflare Pages: the bookable times for 14 days (DEC-409). */
export const onRequestGet = ({ request, env }: { request: Request; env: Env }) => handleSlots(request, env);
