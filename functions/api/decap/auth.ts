import { handleAuth, type Env } from "../../_lib/decap-oauth";

/** GET /api/decap/auth on Cloudflare Pages: start the editor's GitHub sign-in. */
export const onRequestGet = ({ request, env }: { request: Request; env: Env }) => handleAuth(request, env);
