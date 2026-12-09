"use client";

import { useSyncExternalStore, type ReactElement } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  ASSISTANT_AVATAR_CHANGED_EVENT,
  DEFAULT_ASSISTANT_AVATAR,
  normalizeAssistantAvatar,
  type AssistantAvatarId,
} from "@/lib/assistant-avatar";
import { cn } from "@/lib/utils";

const INK = "#3b2418";
const STORAGE_KEY = "hada:assistant-avatar";

// One shared copy of the user's choice for every avatar on the page: read
// from localStorage first (no flash of the default), then from their settings.
let current: AssistantAvatarId = DEFAULT_ASSISTANT_AVATAR;
let started = false;
const listeners = new Set<() => void>();

function setCurrent(id: AssistantAvatarId) {
  if (id === current) return;
  current = id;
  try { window.localStorage.setItem(STORAGE_KEY, id); } catch { /* private mode */ }
  for (const listener of listeners) listener();
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) setCurrent(normalizeAssistantAvatar(stored));
  } catch { /* private mode */ }
  window.addEventListener(ASSISTANT_AVATAR_CHANGED_EVENT, (event) => setCurrent(normalizeAssistantAvatar((event as CustomEvent).detail)));
  try {
    void createClient().from("users").select("settings").maybeSingle()
      .then(({ data }) => { if (data) setCurrent(normalizeAssistantAvatar((data.settings as { assistant_avatar?: unknown } | null)?.assistant_avatar)); }, () => {});
  } catch { /* no Supabase config (tests, signed-out pages): keep the default */ }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => { listeners.delete(listener); };
}

/** The avatar the signed-in user picked (the haetae until they choose). */
export function useAssistantAvatar(): AssistantAvatarId {
  return useSyncExternalStore(subscribe, () => current, () => DEFAULT_ASSISTANT_AVATAR);
}

function TigerHead() {
  const orange = "#e8793a";
  const cream = "#fff4e8";
  return (
    <>
      <circle cx="7.6" cy="8.6" r="3.4" fill={orange} /><circle cx="20.4" cy="8.6" r="3.4" fill={orange} />
      <circle cx="7.6" cy="8.6" r="1.7" fill={cream} /><circle cx="20.4" cy="8.6" r="1.7" fill={cream} />
      <ellipse cx="14" cy="15.6" rx="10.2" ry="9" fill={orange} />
      <path d="M14 7.2 V9.6 M11 7.9 L11.7 9.8 M17 7.9 L16.3 9.8 M4.4 13.6 L7 14.4 M4.4 16.8 L6.8 16.6 M23.6 13.6 L21 14.4 M23.6 16.8 L21.2 16.6"
        stroke={INK} strokeWidth={1.5} strokeLinecap="round" fill="none" />
      <ellipse cx="14" cy="19.4" rx="5.4" ry="3.9" fill={cream} />
      <path d="M12.7 17 H15.3 L14 18.5 Z" fill={INK} stroke={INK} strokeWidth={0.6} strokeLinejoin="round" />
      <circle cx="10" cy="14.2" r="1.25" fill={INK} /><circle cx="18" cy="14.2" r="1.25" fill={INK} />
    </>
  );
}

const MANE = [[1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0.707, -0.707]];

function HaetaeHead() {
  const mane = "#b4572a";
  return (
    <>
      <circle cx="14" cy="15.4" r="10.6" fill={mane} />
      {MANE.map(([c, s]) => <circle key={`${c}:${s}`} cx={14 + 10.4 * c} cy={15.4 + 10.4 * s} r="3.3" fill={mane} />)}
      <path d="M14 1.6 L15.8 7.2 H12.2 Z" fill="#c2410c" stroke="#c2410c" strokeWidth={0.6} strokeLinejoin="round" />
      <ellipse cx="14" cy="15.8" rx="8.2" ry="7.8" fill="#e3c595" />
      <path d="M8.6 12.4 Q10.8 11 13 12.2 M15 12.2 Q17.2 11 19.4 12.4" stroke={INK} strokeWidth={1.3} strokeLinecap="round" fill="none" />
      <circle cx="11" cy="14.6" r="1.05" fill={INK} /><circle cx="17" cy="14.6" r="1.05" fill={INK} />
      <ellipse cx="14" cy="19.6" rx="4.8" ry="3.3" fill="#f4e4c8" />
      <ellipse cx="14" cy="17.9" rx="1.7" ry="1.1" fill={INK} />
      <path d="M12.1 20.6 Q14 21.8 15.9 20.6" stroke={INK} strokeWidth={1} strokeLinecap="round" fill="none" />
    </>
  );
}

function RabbitHead() {
  const fur = "#fffaf3";
  const pink = "#f4a688";
  const outline = "stroke-[#cbbfb2] dark:stroke-[#8a7d71]";
  return (
    <>
      <rect x="8.2" y="1.2" width="4.6" height="12" rx="2.3" transform="rotate(-10 10.5 7)" fill={fur} strokeWidth={0.9} className={outline} />
      <rect x="9.4" y="3" width="2.2" height="8" rx="1.1" transform="rotate(-10 10.5 7)" fill={pink} />
      <rect x="15.2" y="1.2" width="4.6" height="12" rx="2.3" transform="rotate(10 17.5 7)" fill={fur} strokeWidth={0.9} className={outline} />
      <rect x="16.4" y="3" width="2.2" height="8" rx="1.1" transform="rotate(10 17.5 7)" fill={pink} />
      <ellipse cx="14" cy="17.6" rx="8.6" ry="7.8" fill={fur} strokeWidth={0.9} className={outline} />
      <ellipse cx="9.4" cy="19.8" rx="1.6" ry="1" fill={pink} opacity={0.85} /><ellipse cx="18.6" cy="19.8" rx="1.6" ry="1" fill={pink} opacity={0.85} />
      <circle cx="11" cy="17" r="1.15" fill={INK} /><circle cx="17" cy="17" r="1.15" fill={INK} />
      <path d="M13.1 19.3 H14.9 L14 20.3 Z" fill="#d9603a" stroke="#d9603a" strokeWidth={0.5} strokeLinejoin="round" />
    </>
  );
}

const HEADS: Record<AssistantAvatarId, { draw: () => ReactElement; viewBox: string }> = {
  haetae: { draw: HaetaeHead, viewBox: "0 0 28 28" },
  tiger: { draw: TigerHead, viewBox: "0 0 28 28" },
  rabbit: { draw: RabbitHead, viewBox: "0 0 28 28" },
};

interface AvatarArtProps {
  avatar: AssistantAvatarId;
  size?: number;
  /** Accessible name; leave out where a visible "Hada" label sits next to it. */
  label?: string;
  className?: string;
}

/** One avatar drawing, by id (for the picker). Rough art until an illustrator draws the final set. */
export function AssistantAvatarArt({ avatar, size = 32, label, className }: AvatarArtProps) {
  const head = HEADS[avatar];
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <svg width={size} height={size} viewBox={head.viewBox} className={cn("shrink-0", className)} {...a11y}>
      <head.draw />
    </svg>
  );
}

/** Hada's avatar as the signed-in user chose it. */
export function AssistantAvatar(props: Omit<AvatarArtProps, "avatar">) {
  const avatar = useAssistantAvatar();
  return <AssistantAvatarArt avatar={avatar} {...props} />;
}
