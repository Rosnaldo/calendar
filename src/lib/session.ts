import { create } from 'zustand';

/** BroadcastChannel where a login made in another window is announced. */
export const LOGIN_CHANNEL = 'login';

interface SessionState {
  /** undefined until the server answers (Providers loads it). */
  loggedIn: boolean | undefined;
  /** Saves are waiting for the user to log in again (SessionExpiredModal). */
  expired: boolean;
}

export const useSession = create<SessionState>(() => ({ loggedIn: undefined, expired: false }));

/** Visitors only view: the API refuses their changes, so the screens hide them. */
export const useCanEdit = () => useSession((s) => s.loggedIn === true);

let pending: { promise: Promise<void>; resolve: () => void } | undefined;

/** Asks for a new login. Every caller waits for the same one. */
export function requestLogin(): Promise<void> {
  if (!pending) {
    let resolve!: () => void;
    const promise = new Promise<void>((r) => (resolve = r));
    pending = { promise, resolve };
    useSession.setState({ expired: true });
  }
  return pending.promise;
}

/** Call after a successful login: the waiting saves are repeated. */
export function loggedInAgain() {
  const done = pending;
  pending = undefined;
  useSession.setState({ loggedIn: true, expired: false });
  done?.resolve();
}
