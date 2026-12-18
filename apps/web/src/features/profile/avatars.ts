/** Preset avatars. Keys must match the `avatarKey` enum in the OpenAPI spec. */
export const AVATAR_PRESETS = [
  { key: 'spark', glyph: '✨', from: '#3b6fd4', to: '#2f8f83' },
  { key: 'rocket', glyph: '🚀', from: '#d4693b', to: '#a23b6f' },
  { key: 'owl', glyph: '🦉', from: '#6b5b3e', to: '#3e4a6b' },
  { key: 'fox', glyph: '🦊', from: '#d9822b', to: '#8f3b2f' },
  { key: 'cat', glyph: '🐱', from: '#7a5bd4', to: '#3b6fd4' },
  { key: 'robot', glyph: '🤖', from: '#4a6572', to: '#2f8f83' },
  { key: 'wave', glyph: '🌊', from: '#2f8fd4', to: '#2f5f8f' },
  { key: 'leaf', glyph: '🌿', from: '#4fa05b', to: '#2f6f5f' },
  { key: 'bolt', glyph: '⚡', from: '#d4b43b', to: '#d4693b' },
  { key: 'star', glyph: '⭐', from: '#d49b3b', to: '#7a5bd4' },
  { key: 'moon', glyph: '🌙', from: '#3b3f8f', to: '#6b3b8f' },
  { key: 'gem', glyph: '💎', from: '#3bb4d4', to: '#7a5bd4' },
] as const

export type AvatarKey = (typeof AVATAR_PRESETS)[number]['key']

export function avatarFor(key: string | null | undefined) {
  return AVATAR_PRESETS.find((preset) => preset.key === key)
}
