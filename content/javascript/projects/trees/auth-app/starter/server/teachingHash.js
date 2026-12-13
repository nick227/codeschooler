// ⚠️ NOT SECURE — a teaching stand-in for a real password hash.
//
// Real servers store passwords with a slow, salted algorithm such as bcrypt,
// scrypt or Argon2, provided by a vetted library. This function only shows the
// idea: the server keeps a one-way fingerprint of the password, never the
// password itself, and compares fingerprints at sign-in. Do not copy it into
// real software.
export function teachingHash(password) {
  let hash = 5381;
  const text = `codeschooler-demo-salt:${password}`;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
  }
  return `demo-hash-${hash.toString(16)}`;
}
