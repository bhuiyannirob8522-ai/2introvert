export type Region = "worldwide" | "bangladesh";
export type Screen = "home" | "searching" | "chat" | "saved" | "friends" | "ban";
export interface Msg {
  id: string;
  from: "me" | "stranger" | "system";
  text: string;
  ts: number;
  rude?: boolean;
  reaction?: string;
  replyTo?: { id: string; text: string; from: "me" | "stranger" };
}
export interface SavedChat { id: string; ts: number; messages: Msg[] }
export interface Friend { id: string; nickname: string; addedAt: number; online?: boolean }
export interface Settings { sound: boolean; alerts: boolean; dark: boolean }
