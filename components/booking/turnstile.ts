import { CLIENT_TIMEOUT_MS } from "~/lib/booking-contract";

/** Cloudflare Turnstile's script, rendered explicitly (DEC-409 plan part 2). public/_headers allows it on /book/ only. */
export const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** The part of Turnstile's browser API the form uses. */
export type TurnstileApi = {
  render: (
    el: HTMLElement,
    options: {
      sitekey: string;
      appearance: "interaction-only";
      execution: "execute";
      callback: (token: string) => void;
      "error-callback": () => void;
      "expired-callback": () => void;
    },
  ) => string;
  execute: (widget: string) => void;
  reset: (widget: string) => void;
  remove: (widget: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;

/**
 * Loads Turnstile's script once. It fails (and the form shows the email fallback) when the script does not load or
 * does not arrive within the contract's client timeout.
 */
export function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window !== "undefined" && window.turnstile) return Promise.resolve(window.turnstile);
  if (loading) return loading;
  loading = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    const timer = setTimeout(() => fail(), CLIENT_TIMEOUT_MS);
    function fail() {
      clearTimeout(timer);
      loading = null;
      script.remove();
      reject(new Error("Turnstile did not load"));
    }
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.onload = () => {
      clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * One Turnstile widget in a container: invisible until Cloudflare needs a click ("interaction-only"), run only when
 * the reader confirms ("execute"). token() runs the check and resolves with a fresh token; it rejects when the check
 * fails. Each token is used once, so the widget is reset after every attempt.
 */
export function mountTurnstile(api: TurnstileApi, el: HTMLElement, sitekey: string) {
  let waiting: { resolve: (t: string) => void; reject: (e: Error) => void } | null = null;
  const settle = (token: string | null) => {
    const w = waiting;
    waiting = null;
    if (!w) return;
    if (token) w.resolve(token);
    else w.reject(new Error("Turnstile check failed"));
  };
  const widget = api.render(el, {
    sitekey,
    appearance: "interaction-only",
    execution: "execute",
    callback: (token) => settle(token),
    "error-callback": () => settle(null),
    "expired-callback": () => settle(null),
  });
  return {
    token(): Promise<string> {
      settle(null);
      return new Promise<string>((resolve, reject) => {
        waiting = { resolve, reject };
        api.execute(widget);
      });
    },
    reset() {
      api.reset(widget);
    },
    remove() {
      settle(null);
      api.remove(widget);
    },
  };
}

export type TurnstileWidget = ReturnType<typeof mountTurnstile>;
