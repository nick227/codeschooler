// Session tokens for the simulated server. A token is a value the server
// hands out at sign-in and remembers; the client sends it back on every
// protected request. (Real servers use long, unguessable random tokens; the
// numbered tokens here keep the simulation predictable.)

export function createSessions() {
  const live = new Map();
  let counter = 0;
  return {
    create(userId) {
      counter += 1;
      const token = `session-${counter}`;
      live.set(token, userId);
      return token;
    },
    userFor: (token) => (live.has(token) ? live.get(token) : null),
    destroy(token) {
      live.delete(token);
    },
  };
}
