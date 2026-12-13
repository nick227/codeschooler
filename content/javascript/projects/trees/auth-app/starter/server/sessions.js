// Session tokens for the simulated server. A token is a value the server
// hands out at sign-in and remembers; the client sends it back on every
// protected request. (Real servers use long, unguessable random tokens; the
// numbered tokens here keep the simulation predictable.)

export function createSessions() {
  // Milestone 3: keep a Map from token to userId and a counter.
  //   create(userId)  → a new token "session-1", "session-2", …
  //   userFor(token)  → the userId for a live token, otherwise null
  //   destroy(token)  → forget the token (signing out)
  return {
    create: () => 'session-0',
    userFor: () => null,
    destroy() {},
  };
}
