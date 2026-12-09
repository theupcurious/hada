/** Which character stands for Hada next to replies and on approval cards. Stored in users.settings.assistant_avatar. */
export type AssistantAvatarId = "haetae" | "tiger" | "rabbit";

export const DEFAULT_ASSISTANT_AVATAR: AssistantAvatarId = "haetae";

export const ASSISTANT_AVATARS: ReadonlyArray<{ id: AssistantAvatarId; name: string; description: string }> = [
  { id: "haetae", name: "Haetae", description: "The palace guardian." },
  { id: "tiger", name: "Tiger", description: "Warm and confident." },
  { id: "rabbit", name: "Moon rabbit", description: "The tireless helper." },
];

/** Fired with the new id as `detail` after the user picks an avatar, so open views switch at once. */
export const ASSISTANT_AVATAR_CHANGED_EVENT = "hada:assistant-avatar-changed";

/** A known avatar id, else the default (so a retired choice like "crane" falls back to the haetae). */
export function normalizeAssistantAvatar(value: unknown): AssistantAvatarId {
  return ASSISTANT_AVATARS.some((avatar) => avatar.id === value) ? (value as AssistantAvatarId) : DEFAULT_ASSISTANT_AVATAR;
}
