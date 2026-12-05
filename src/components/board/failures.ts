// Friendly failure messages for the staff screens. The projector shows these during
// the demo, so never a raw server error: one plain sentence and, where it helps, the code.

/** The board API answered 401: the staff session has ended. */
export class SignedOutError extends Error {
  constructor() {
    super("You've been signed out.");
  }
}

/** A request failed; `message` is already friendly and safe to show. */
export class FriendlyError extends Error {}

export const OFFLINE = "The workshop server didn't answer. Check the connection.";

/** A friendly sentence for an HTTP failure (the server's own text stays out of the UI). */
export function httpFailure(status: number): string {
  if (status >= 500) return `The workshop server had a problem (error ${status}).`;
  if (status === 403) return "You don't have access to this.";
  if (status === 404) return "The workshop server couldn't find this.";
  return `The workshop server refused the request (error ${status}).`;
}

/** Turns anything a fetch can throw into a FriendlyError or a SignedOutError. */
export function asFriendly(e: unknown): FriendlyError | SignedOutError {
  if (e instanceof SignedOutError || e instanceof FriendlyError) return e;
  // fetch rejects with a TypeError when the network or the server is unreachable.
  return new FriendlyError(OFFLINE);
}

/** "14:05", in the workshop's time zone, for "showing the plan from 14:05". */
export function clock(at: Date) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(at);
}
