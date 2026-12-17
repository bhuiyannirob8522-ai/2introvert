"use client";
import { X } from "lucide-react";
export function Logo({ size = "text-4xl" }: { size?: string }) {
  return (
    <span className={`font-extrabold tracking-tight ${size}`} aria-label="2introvert">
      <span style={{ color: "#FFD166" }}>2</span>
      <span>introvert</span>
    </span>
  );
}
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fade-up max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-zinc-900 sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className="flex w-full items-center justify-between py-3 text-left" aria-pressed={value}>
      <span className="text-sm font-medium">{label}</span>
      <span className={`relative h-7 w-12 rounded-full transition ${value ? "bg-[#28B45A]" : "bg-zinc-300 dark:bg-zinc-700"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${value ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}
export const INFO: Record<string, { title: string; body: string[] }> = {
  Help: { title: "Help", body: ["Tap Start chatting to meet one random stranger. Text only — no photos, no voice.", "Tap Next twice to skip to a new stranger. Use the three-dots menu to report, block, or save a chat.", "Saved chats and friends live only on this phone/browser."] },
  Updates: { title: "Updates", body: ["v1.0 — Anonymous random chat, friends with backup code, saved chats, safety filters for numbers and links."] },
  Safety: { title: "Safety", body: ["Never share your phone number, address, school/workplace, or meet a stranger alone.", "Numbers, emails and links are automatically hidden. Report anyone who breaks the rules — they can be banned.", "In an emergency call 999. For emotional support, Kaan Pete Roi: +880 9612-119911."] },
  Terms: { title: "Terms", body: ["You must be 18 or older. Be respectful. No sexual content, spam, scams, or sharing contact details.", "Breaking the rules can lead to a ban. Chats are not stored on our servers; reported chats may be reviewed."] },
  Privacy: { title: "Privacy", body: ["No signup, no profiles, no ads, no tracking cookies.", "Chats exist only in server memory and are deleted when both people leave (max 2 minutes).", "Saved chats, friends, blocks and settings are stored only in your browser (localStorage)."] },
};
