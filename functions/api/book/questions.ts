import { handleQuestions, type Env } from "../../_lib/booking.ts";

/** GET /api/book/questions on Cloudflare Pages: the booking questions, in Bookings' order (DEC-409). */
export const onRequestGet = ({ request, env }: { request: Request; env: Env }) => handleQuestions(request, env);
