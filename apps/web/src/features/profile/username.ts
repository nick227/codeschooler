export const USERNAME_MIN = 2
export const USERNAME_MAX = 20
export const USERNAME_RE = new RegExp(`^[a-z0-9_-]{${USERNAME_MIN},${USERNAME_MAX}}$`)
export const USERNAME_RULES = `${USERNAME_MIN}–${USERNAME_MAX} characters: a–z, 0–9, _ or -`
