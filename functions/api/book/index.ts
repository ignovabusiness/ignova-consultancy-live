import { handleBook, type Env } from "../../_lib/booking.ts";

/** POST /api/book on Cloudflare Pages: make a booking (DEC-409). */
export const onRequestPost = ({ request, env }: { request: Request; env: Env }) => handleBook(request, env);
