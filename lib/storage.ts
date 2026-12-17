import type { Friend, Msg, SavedChat, Settings } from "./types";
const K = { saved: "2i_saved", friends: "2i_friends", blocked: "2i_blocked", settings: "2i_settings", lastChat: "2i_last_chat", saveCount: "2i_save_count" };
function read<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
function write(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }

export function loadSettings(): Settings | null { return read<Settings | null>(K.settings, null); }
export function saveSettings(s: Settings) { write(K.settings, s); }

// Saved chats: max 5/day, auto-delete after 24h
export function loadSavedChats(): SavedChat[] {
  const now = Date.now();
  const chats = read<SavedChat[]>(K.saved, []).filter((c) => now - c.ts < 24 * 3600 * 1000);
  write(K.saved, chats);
  return chats;
}
export function saveChat(messages: Msg[]): { ok: boolean; reason?: string } {
  const today = new Date().toDateString();
  const rec = read<{ day: string; count: number }>(K.saveCount, { day: today, count: 0 });
  const count = rec.day === today ? rec.count : 0;
  if (count >= 5) return { ok: false, reason: "You can save up to 5 chats per day." };
  const chats = loadSavedChats();
  chats.unshift({ id: Math.random().toString(36).slice(2), ts: Date.now(), messages });
  write(K.saved, chats);
  write(K.saveCount, { day: today, count: count + 1 });
  return { ok: true };
}
export function deleteSavedChat(id: string) { write(K.saved, loadSavedChats().filter((c) => c.id !== id)); }
export function deleteAllSavedChats() { write(K.saved, []); }

// Last ended chat kept 10 minutes so it can be saved from home
export function stashLastChat(messages: Msg[]) { write(K.lastChat, { ts: Date.now(), messages }); }
export function loadLastChat(): Msg[] | null {
  const v = read<{ ts: number; messages: Msg[] } | null>(K.lastChat, null);
  if (!v || Date.now() - v.ts > 10 * 60 * 1000) return null;
  return v.messages;
}
export function clearLastChat() { try { localStorage.removeItem(K.lastChat); } catch {} }

// Block list: 30 days
export function blockStranger(id: string) {
  const list = read<{ id: string; until: number }[]>(K.blocked, []);
  list.push({ id, until: Date.now() + 30 * 24 * 3600 * 1000 });
  write(K.blocked, list);
}
export function blockedIds(): string[] {
  const now = Date.now();
  return read<{ id: string; until: number }[]>(K.blocked, []).filter((b) => b.until > now).map((b) => b.id);
}

// Friends + backup code (base64 of JSON, local only)
export function loadFriends(): Friend[] { return read<Friend[]>(K.friends, []); }
export function saveFriends(f: Friend[]) { write(K.friends, f); }
export function exportBackupCode(): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(loadFriends()))));
}
export function importBackupCode(code: string): boolean {
  try {
    const f = JSON.parse(decodeURIComponent(escape(atob(code.trim())))) as Friend[];
    if (!Array.isArray(f)) return false;
    saveFriends(f);
    return true;
  } catch { return false; }
}
