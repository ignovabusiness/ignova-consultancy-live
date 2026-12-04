import { handleCallback, type Env } from "../../_lib/decap-oauth";

/** GET /api/decap/callback on Cloudflare Pages: GitHub's return from the editor's sign-in. */
export const onRequestGet = ({ request, env }: { request: Request; env: Env }) => handleCallback(request, env);
