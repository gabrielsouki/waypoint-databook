/* Waypoint Databook — static demo backend.

   The original component talked to a Supabase project at runtime (auth + a
   `documentos`/`vocabulario` read + file storage). For a login-free, read-only
   portfolio demo there is no server: this file provides a tiny stand-in that
   implements just the slice of the supabase-js API the component calls, backed
   by the static arrays in data.js, and reports an always-signed-in session so
   the login screen is skipped.

   It is deliberately minimal — it is not Supabase, it just quacks enough like
   it for the read paths. Write paths are hidden in read-only mode. */

window.supabase = (function () {
  const DATA = window.DATABOOK_DATA || { documents: [], vocabulary: [] };

  // A resolved query: whatever `.order()` returns must be awaitable and yield
  // { data, error } — that is the exact shape carregar() destructures.
  const query = (rows) => {
    const result = Promise.resolve({ data: rows, error: null });
    // The component only ever calls .select(...).order(...); both return the
    // same awaitable so the chain resolves to the rows.
    result.select = () => result;
    result.order = () => result;
    return result;
  };

  const table = (name) =>
    name === "documentos" ? query(DATA.documents)
    : name === "vocabulario" ? query(DATA.vocabulary)
    : query([]);

  // One fake, always-present session. No real identity — a placeholder id is
  // enough for the component's "is there a session?" check.
  const session = { user: { id: "demo-user", email: "demo@waypoint.example" } };

  return {
    createClient() {
      return {
        from: (name) => ({
          select: () => table(name),
          order: () => table(name),
        }),
        auth: {
          // Fire the initial event asynchronously, like supabase-js does.
          onAuthStateChange(cb) {
            Promise.resolve().then(() => cb("SIGNED_IN", session));
            return { data: { subscription: { unsubscribe() {} } } };
          },
          getSession() {
            return Promise.resolve({ data: { session } });
          },
          signInWithPassword() {
            return Promise.resolve({ data: { session }, error: null });
          },
          signOut() {
            return Promise.resolve({ error: null });
          },
        },
        // No file storage in the demo — documents are links. Guard anyway so a
        // stray call resolves harmlessly instead of throwing.
        storage: {
          from: () => ({
            createSignedUrl: () =>
              Promise.resolve({ data: { signedUrl: "#" }, error: null }),
          }),
        },
      };
    },
  };
})();
