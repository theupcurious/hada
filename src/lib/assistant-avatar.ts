/** Which character stands for Hada next to replies and on approval cards. Stored in users.settings.assistant_avatar. */
export type AssistantAvatarId = "tiger" | "haetae" | "crane";

export const DEFAULT_ASSISTANT_AVATAR: AssistantAvatarId = "tiger";

export const ASSISTANT_AVATARS: ReadonlyArray<{ id: AssistantAvatarId; name: string; description: string }> = [
  { id: "tiger", name: "Tiger", description: "Warm and confident." },
  { id: "haetae", name: "Haetae", description: "The palace guardian." },
  { id: "crane", name: "Crane", description: "Calm and precise." },
];

/** Fired with the new id as `detail` after the user picks an avatar, so open views switch at once. */
export const ASSISTANT_AVATAR_CHANGED_EVENT = "hada:assistant-avatar-changed";

/** A known avatar id, else the default. */
export function normalizeAssistantAvatar(value: unknown): AssistantAvatarId {
  return ASSISTANT_AVATARS.some((avatar) => avatar.id === value) ? (value as AssistantAvatarId) : DEFAULT_ASSISTANT_AVATAR;
}
