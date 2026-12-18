"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark, Users, Moon, Sun, Settings as SettingsIcon, Send, MoreVertical, Flag, Ban,
  Save, ImageDown, LogOut, Volume2, Bell, ShieldAlert, Heart, Copy, Trash2, Globe, MapPin,
} from "lucide-react";
import { io, type Socket } from "socket.io-client";
import { Logo, Modal, Toggle, INFO } from "@/components/ui";
import { filterMessage, isRude, isLateNight } from "@/lib/filters";
import * as store from "@/lib/storage";
import { demoOpener, demoReply, DEMO_COUNTRIES } from "@/lib/demo";
import type { Friend, Msg, Region, SavedChat, Screen, Settings } from "@/lib/types";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "";
const TURNSTILE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
const EMOJIS = ["😂", "🤍", "😮", "😢", "😠", "👍"];
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

export default function Home() {
  const [screen, setScreen] = useState<Screen>("home");
  const [settings, setSettings] = useState<Settings>({ sound: true, alerts: true, dark: false });
  const [online, setOnline] = useState<number | null>(null);
  const [floatEmoji, setFloatEmoji] = useState("");
  const [strangerLeft, setStrangerLeft] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState<Msg | null>(null);
  const [replyingTo, setReplyingTo] = useState<Msg | null>(null);
  const [highlightId, setHighlightId] = useState("");
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeRef = useRef<{ id: string; x: number; dx: number } | null>(null);
  const [swipeDx, setSwipeDx] = useState<{ id: string; dx: number }>({ id: "", dx: 0 });
  const [region, setRegion] = useState<Region>("worldwide");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [lookingFor, setLookingFor] = useState<"anyone" | "male" | "female">("anyone");
  const [strangerGender, setStrangerGender] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [modal, setModal] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [status, setStatus] = useState("Connected");
  const [country, setCountry] = useState<{ flag: string; name: string } | null>(null);
  const [nextArmed, setNextArmed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [saved, setSaved] = useState<SavedChat[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [friendPrompt, setFriendPrompt] = useState(false);
  const [friendAsked, setFriendAsked] = useState(false);
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [lastChat, setLastChat] = useState<Msg[] | null>(null);
  const [backupCode, setBackupCode] = useState("");
  const [importCode, setImportCode] = useState("");
  const [banLeft, setBanLeft] = useState(23 * 3600 + 59 * 60);
  const [appeal, setAppeal] = useState("");
  const socketRef = useRef<Socket | null>(null);
  const demoTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const strangerIdRef = useRef<string>(uid());
  const flaggedRef = useRef(false);
  const sendTimesRef = useRef<number[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const demoTurnRef = useRef(0);

  const myCount = useMemo(() => messages.filter((m) => m.from === "me").length, [messages]);
  const theirCount = useMemo(() => messages.filter((m) => m.from === "stranger").length, [messages]);
  const socialUnlocked = myCount >= 10 && theirCount >= 10;

  // --- init: settings/theme, saved/friends, ban demo, online counter ---
  useEffect(() => {
    const savedSettings = store.loadSettings();
    const dark = savedSettings ? savedSettings.dark : window.matchMedia("(prefers-color-scheme: dark)").matches;
    const s = { sound: savedSettings?.sound ?? true, alerts: savedSettings?.alerts ?? true, dark };
    setSettings(s);
    document.documentElement.classList.toggle("dark", dark);
    setSaved(store.loadSavedChats());
    setFriends(store.loadFriends().map((f, i) => ({ ...f, online: i % 2 === 0 })));
    setLastChat(store.loadLastChat());
    const g = localStorage.getItem("2introvert.gender"); if (g === "male" || g === "female") setGender(g);
    if (new URLSearchParams(window.location.search).get("ban") === "1") setScreen("ban");
    if (!WS_URL) {
      setOnline(128);
      const iv = setInterval(() => setOnline((o) => Math.max(40, (o ?? 128) + Math.floor(Math.random() * 17) - 8)), 4000);
      return () => clearInterval(iv);
    }
    const sock = io(WS_URL, { transports: ["polling", "websocket"] });
    socketRef.current = sock;
    sock.on("online", (n: number) => setOnline(n));
    return () => { sock.disconnect(); socketRef.current = null; };
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, typing, screen]);

  useEffect(() => {
    if (screen !== "ban") return;
    const iv = setInterval(() => setBanLeft((b) => Math.max(0, b - 1)), 1000);
    return () => clearInterval(iv);
  }, [screen]);

  const updateSettings = (patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      store.saveSettings(next);
      document.documentElement.classList.toggle("dark", next.dark);
      return next;
    });
  };

  const beep = useCallback(() => {
    if (!settings.sound) return;
    try {
      const ctx = new AudioContext();
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; g.gain.value = 0.05;
      o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.12);
    } catch {}
  }, [settings.sound]);

  const pushMsg = useCallback((m: Omit<Msg, "ts" | "id"> & { id?: string }) => {
    setMessages((prev) => [...prev, { ...m, id: m.id || uid(), ts: Date.now() }]);
  }, []);

  const systemNotice = useCallback((text: string) => pushMsg({ from: "system", text }), [pushMsg]);

  // --- friends prompt after both >=10, no flags ---
  useEffect(() => {
    if (screen === "chat" && socialUnlocked && !friendAsked && !flaggedRef.current) {
      setFriendPrompt(true);
    }
  }, [screen, socialUnlocked, friendAsked]);

  const endChat = useCallback((toHome = true) => {
    demoTimers.current.forEach(clearTimeout);
    demoTimers.current = [];
    socketRef.current?.emit("leave");
    setMessages((prev) => {
      const real = prev.filter((m) => m.from !== "system");
      if (real.length) { store.stashLastChat(prev); setLastChat(prev); }
      return prev;
    });
    setTyping(false); setNextArmed(false); setMenuOpen(false);
    setFriendPrompt(false); setFriendAsked(false);
    if (toHome) setScreen("home");
  }, []);

  // --- demo stranger engine ---
  const demoStrangerSay = useCallback((text: string, delay = 1400) => {
    const t1 = setTimeout(() => setTyping(true), Math.max(300, delay - 900));
    const t2 = setTimeout(() => {
      setTyping(false);
      const { text: filtered } = filterMessage(text, false);
      pushMsg({ from: "stranger", text: filtered, rude: isRude(filtered) });
      beep();
      if (settings.alerts && document.hidden && "Notification" in window && Notification.permission === "granted") {
        new Notification("2introvert", { body: "Stranger sent a message" });
      }
    }, delay);
    demoTimers.current.push(t1, t2);
  }, [pushMsg, beep, settings.alerts]);

  const startDemoChat = useCallback(() => {
    strangerIdRef.current = uid();
    demoTurnRef.current = 0;
    flaggedRef.current = false;
    const c = region === "bangladesh" ? DEMO_COUNTRIES[0] : DEMO_COUNTRIES[Math.floor(Math.random() * DEMO_COUNTRIES.length)];
    setCountry(c.code === "BD" ? null : { flag: c.flag, name: c.name });
    setStatus("Connected");
    setMessages([]);
    setScreen("chat");
    if (isLateNight()) {
      setTimeout(() => systemNotice("Late-night safety tip: don't share your phone number or address, and never meet a stranger alone."), 400);
    }
    // occasional weak-signal moment
    if (Math.random() < 0.35) {
      const t = setTimeout(() => {
        setStatus("Stranger has a weak signal. Reconnecting...");
        setTimeout(() => setStatus("Connected"), 2600);
      }, 9000 + Math.random() * 8000);
      demoTimers.current.push(t);
    }
    demoStrangerSay(demoOpener(), 2200);
  }, [region, demoStrangerSay, systemNotice]);

  const startSearch = useCallback(() => {
    setScreen("searching"); setStrangerLeft(false); setReplyingTo(null); setSelectedMsg(null);
    setMessages([]); setFriendAsked(false); setFriendPrompt(false);
    if (WS_URL) {
      if (!socketRef.current) {
        const s = io(WS_URL, { transports: ["polling", "websocket"] });
        socketRef.current = s;
        s.on("online", (n: number) => setOnline(n));
      }
      if (!(socketRef.current as unknown as { _handlers?: boolean })._handlers) {
        const s = socketRef.current;
        (s as unknown as { _handlers?: boolean })._handlers = true;
        s.on("matched", (data: { strangerId: string; gender?: string; country?: { flag: string; name: string } }) => {
          setStrangerGender(data.gender || "");
          strangerIdRef.current = data.strangerId;
          setCountry(data.country ?? null);
          setStatus("Connected"); setStrangerLeft(false); setReplyingTo(null); setSelectedMsg(null); setScreen("chat");
          if (isLateNight()) systemNotice("Late-night safety tip: don't share your phone number or address, and never meet a stranger alone.");
        });
        s.on("message", (data: { text: string; id?: string; replyTo?: { id: string; text: string; from: "me" | "stranger" } }) => {
          setTyping(false);
          pushMsg({ id: data.id, from: "stranger", text: data.text, rude: isRude(data.text), replyTo: data.replyTo ? { ...data.replyTo, from: data.replyTo.from === "me" ? "stranger" : "me" } : undefined });
          beep();
        });
        s.on("typing", (v: boolean) => setTyping(v));
        s.on("reaction", (data: string | { emoji: string; msgId?: string }) => {
          const emoji = typeof data === "string" ? data : data.emoji;
          const msgId = typeof data === "string" ? undefined : data.msgId;
          setFloatEmoji(emoji);
          setTimeout(() => setFloatEmoji(""), 1600);
          setMessages((prev) => {
            if (msgId) return prev.map((m) => m.id === msgId ? { ...m, reaction: emoji } : m);
            const c = [...prev];
            for (let i = c.length - 1; i >= 0; i--) if (c[i].from === "me") { c[i] = { ...c[i], reaction: emoji }; break; }
            return c;
          });
        });
        s.on("stranger-left", () => { setReplyingTo(null); setSelectedMsg(null); setStrangerLeft(true); setTyping(false); setStatus("Stranger left"); systemNotice("Stranger left the chat."); beep(); });
        s.on("reconnecting", () => setStatus("Stranger has a weak signal. Reconnecting..."));
        s.on("friend-yes", () => addFriend());
      }
      socketRef.current.emit("join-queue", { region, gender, lookingFor, blocked: store.blockedIds() });
    } else {
      const t = setTimeout(startDemoChat, 1600 + Math.random() * 1800);
      demoTimers.current.push(t);
    }
  }, [region, gender, lookingFor, startDemoChat, pushMsg, beep, systemNotice]);

  const addFriend = useCallback(() => {
    const f: Friend = { id: strangerIdRef.current, nickname: "Stranger " + Math.floor(100 + Math.random() * 900), addedAt: Date.now(), online: true };
    setFriends((prev) => { const next = [...prev, f]; store.saveFriends(next); return next; });
    systemNotice("You are friends now. Find them in your Friends list.");
    setFriendPrompt(false); setFriendAsked(true);
  }, [systemNotice]);

  const send = () => {
    const raw = input.trim();
    if (!raw || screen !== "chat") return;
    const now = Date.now();
    sendTimesRef.current = sendTimesRef.current.filter((t) => now - t < 5000);
    if (sendTimesRef.current.length >= 6) {
      setCooldown(5);
      systemNotice("Slow down — too many messages. Wait a few seconds.");
      const iv = setInterval(() => setCooldown((c) => { if (c <= 1) { clearInterval(iv); return 0; } return c - 1; }), 1000);
      return;
    }
    sendTimesRef.current.push(now);
    const { text, masked } = filterMessage(raw, socialUnlocked);
    if (isRude(raw)) flaggedRef.current = true;
    const msgId = uid();
    const reply = replyingTo ? { id: replyingTo.id, text: replyingTo.text.slice(0, 120), from: replyingTo.from === "me" ? "me" as const : "stranger" as const } : undefined;
    pushMsg({ id: msgId, from: "me", text, replyTo: reply });
    setInput(""); setReplyingTo(null); setSelectedMsg(null);
    if (masked) systemNotice("Contact details were hidden for safety (***).");
    if (WS_URL) {
      socketRef.current?.emit("message", { text, id: msgId, replyTo: reply });
      socketRef.current?.emit("typing", false);
    } else {
      demoTurnRef.current += 1;
      demoStrangerSay(demoReply(raw, demoTurnRef.current), 1500 + Math.random() * 2200);
      if (Math.random() < 0.18) {
        const t = setTimeout(() => {
          const emoji = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
          setMessages((prev) => { const c = [...prev]; for (let i = c.length - 1; i >= 0; i--) if (c[i].from === "me") { c[i] = { ...c[i], reaction: emoji }; break; } return c; });
        }, 900);
        demoTimers.current.push(t);
      }
    }
  };

  const react = (emoji: string, target?: Msg) => {
    setFloatEmoji(emoji);
    setTimeout(() => setFloatEmoji(""), 1600);
    const msgId = target?.id;
    setMessages((prev) => {
      if (msgId) return prev.map((m) => m.id === msgId ? { ...m, reaction: emoji } : m);
      const c = [...prev];
      for (let i = c.length - 1; i >= 0; i--) if (c[i].from === "stranger") { c[i] = { ...c[i], reaction: emoji }; break; }
      return c;
    });
    socketRef.current?.emit("reaction", { emoji, msgId });
    setSelectedMsg(null);
  };

  const saveCurrentChat = (msgs: Msg[]) => {
    const r = store.saveChat(msgs.filter((m) => m.from !== "system"));
    setNotice(r.ok ? "Chat saved on this phone (auto-deletes in 24h)." : r.reason || "Could not save.");
    setSaved(store.loadSavedChats());
    setTimeout(() => setNotice(""), 3500);
  };

  const saveAsPicture = () => {
    const real = messages.filter((m) => m.from !== "system").slice(-30);
    const c = document.createElement("canvas");
    c.width = 900; c.height = 160 + real.length * 92;
    const g = c.getContext("2d"); if (!g) return;
    g.fillStyle = settings.dark ? "#18181b" : "#f4f4f5"; g.fillRect(0, 0, c.width, c.height);
    g.font = "bold 44px sans-serif"; g.fillStyle = "#FFD166"; g.fillText("2", 40, 70);
    g.fillStyle = settings.dark ? "#fafafa" : "#18181b"; g.fillText("introvert", 78, 70);
    g.font = "30px sans-serif";
    real.forEach((m, i) => {
      const y = 140 + i * 92;
      const label = m.from === "me" ? "You: " : "Stranger: ";
      g.fillStyle = m.from === "me" ? "#28B45A" : "#5B1E7A";
      const text = (label + m.text).slice(0, 64);
      g.fillText(text, m.from === "me" ? Math.max(40, 860 - g.measureText(text).width) : 40, y);
    });
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png"); a.download = "2introvert-chat.png"; a.click();
    setMenuOpen(false);
  };

  const report = async (reason: string) => {
    flaggedRef.current = true;
    const last50 = messages.filter((m) => m.from !== "system").slice(-50)
      .map((m) => ({ from: m.from, text: filterMessage(m.text, true).text }));
    try {
      await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason, messages: last50 }) });
    } catch {}
    socketRef.current?.emit("report", { reason, messages: last50 });
    setReportOpen(false);
    setNotice("Reported. Finding you a new stranger...");
    endChat(false);
    startSearch();
  };

  const nextChat = () => {
    if (!nextArmed) { setNextArmed(true); setTimeout(() => setNextArmed(false), 3000); return; }
    endChat(false);
    startSearch();
  };

  const fmtBan = () => {
    const h = Math.floor(banLeft / 3600), m = Math.floor((banLeft % 3600) / 60), s = banLeft % 60;
    return `${h}h ${m}m ${s}s`;
  };

  // ---------- BAN SCREEN ----------
  if (screen === "ban") {
    return (
      <main className="app-shell mx-auto flex w-full max-w-md flex-col items-center justify-center gap-4 overflow-hidden bg-white px-6 text-center text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
        <ShieldAlert size={56} className="text-red-500" />
        <h1 className="text-2xl font-extrabold">You are temporarily banned</h1>
        <p className="text-sm text-zinc-500">Rules were broken in a chat. You can chat again in:</p>
        <p className="text-4xl font-extrabold tabular-nums">{fmtBan()}</p>
        <p className="text-xs text-zinc-500">Ban ID: 2I-{strangerIdRef.current.slice(0, 8).toUpperCase()}</p>
        <textarea value={appeal} onChange={(e) => setAppeal(e.target.value.slice(0, 1000))} rows={4}
          placeholder="Appeal: tell us what happened (max 1000 characters)"
          className="w-full rounded-2xl border border-zinc-300 bg-white p-3 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
        <p className="self-end text-xs text-zinc-400">{appeal.length}/1000</p>
        <button className="w-full rounded-full bg-[#5B1E7A] py-3 font-bold text-white" onClick={() => { setNotice("Appeal sent."); setScreen("home"); }}>Send appeal</button>
        <button className="text-sm underline" onClick={() => setModal("crisis")}>I need support</button>
        {modal === "crisis" && <CrisisModal onClose={() => setModal(null)} />}
      </main>
    );
  }

  return (
    <main className="app-shell mx-auto flex w-full max-w-md flex-col overflow-hidden bg-white text-zinc-900 shadow-xl dark:bg-zinc-950 dark:text-zinc-50">
      {notice && <div className="fade-up fixed left-1/2 top-4 z-[60] w-[92%] max-w-sm -translate-x-1/2 rounded-2xl bg-zinc-900 px-4 py-3 text-center text-sm font-medium text-white shadow-2xl dark:bg-white dark:text-zinc-900">{notice}</div>}

      {/* ---------- HOME ---------- */}
      {screen === "home" && (
        <>
          <header className="flex items-center justify-between px-4 pt-4">
            <Logo size="text-2xl" />
            <div className="flex items-center gap-1">
              <IconBtn label="Saved chats" onClick={() => { setSaved(store.loadSavedChats()); setScreen("saved"); }}><Bookmark size={21} /></IconBtn>
              <IconBtn label="Friends" onClick={() => setScreen("friends")}><Users size={21} /></IconBtn>
              <IconBtn label="Toggle dark mode" onClick={() => updateSettings({ dark: !settings.dark })}>{settings.dark ? <Sun size={21} /> : <Moon size={21} />}</IconBtn>
              <IconBtn label="Settings" onClick={() => setModal("settings")}><SettingsIcon size={21} /></IconBtn>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-8 [-webkit-overflow-scrolling:touch]">
            <div className="text-center">
              <Logo size="text-5xl" />
              <p className="mt-3 text-[15px] text-zinc-500 dark:text-zinc-400">Talk to one random stranger. Text only. No signup.</p>
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-zinc-100 px-4 py-1.5 text-sm font-semibold dark:bg-zinc-800">
                <span className="search-dot inline-block h-2.5 w-2.5 rounded-full bg-[#28B45A]" />
                {online === null ? "Connecting…" : `${online} people online`}
              </p>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-2 rounded-full bg-zinc-100 p-1.5 dark:bg-zinc-800" role="tablist" aria-label="Region">
              <button onClick={() => setRegion("worldwide")} className={`flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-bold transition ${region === "worldwide" ? "bg-[#5B1E7A] text-white shadow" : "text-zinc-500"}`}><Globe size={16} /> Worldwide</button>
              <button onClick={() => setRegion("bangladesh")} className={`flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-bold transition ${region === "bangladesh" ? "bg-[#28B45A] text-white shadow" : "text-zinc-500"}`}><MapPin size={16} /> Only Bangladesh 🇧🇩</button>
            </div>

            <p className="mt-6 text-sm font-bold">I am</p>
            <div className="mt-2 grid grid-cols-2 gap-2" role="tablist" aria-label="Your gender">
              <button onClick={() => { setGender("male"); localStorage.setItem("2introvert.gender", "male"); }} className={`rounded-full py-3 text-sm font-bold transition ${gender === "male" ? "bg-[#027eb5] text-white shadow" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"}`}>Male</button>
              <button onClick={() => { setGender("female"); localStorage.setItem("2introvert.gender", "female"); }} className={`rounded-full py-3 text-sm font-bold transition ${gender === "female" ? "bg-[#d6336c] text-white shadow" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"}`}>Female</button>
            </div>
            <p className="mt-4 text-sm font-bold">Chat with</p>
            <div className="mt-2 grid grid-cols-3 gap-2" role="tablist" aria-label="Looking for">
              {(["anyone", "male", "female"] as const).map((v) => (
                <button key={v} onClick={() => setLookingFor(v)} className={`rounded-full py-2.5 text-sm font-bold capitalize transition ${lookingFor === v ? "bg-[#5B1E7A] text-white shadow" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"}`}>{v}</button>
              ))}
            </div>

            <section className="mt-6 rounded-3xl border border-zinc-200 p-5 dark:border-zinc-800">
              <h2 className="font-bold">Before you start</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-600 dark:text-zinc-300">
                <li>18+ only</li><li>Be respectful</li><li>No sexual content</li>
                <li>No numbers or links (they get hidden)</li><li>No spam</li>
              </ul>
              <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#28B45A]" />
                <span>I am 18 or older and agree to the rules, Terms, and Privacy Policy.</span>
              </label>
            </section>

            {TURNSTILE_KEY && <p className="mt-4 text-center text-xs text-zinc-400">Bot check (Turnstile) will run before matching.</p>}

            <button disabled={!agreed || !gender} onClick={startSearch}
              className="mt-6 w-full rounded-full bg-[#28B45A] py-4 text-lg font-extrabold text-white shadow-lg transition enabled:active:scale-[0.98] disabled:bg-zinc-300 disabled:text-zinc-600 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-300">
              Start chatting
            </button>
            {!WS_URL && <p className="mt-2 text-center text-xs text-zinc-400">Demo mode — a simulated stranger will chat with you.</p>}

            {lastChat && lastChat.length > 0 && (
              <button onClick={() => { saveCurrentChat(lastChat); store.clearLastChat(); setLastChat(null); }}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-zinc-300 py-3 text-sm font-bold dark:border-zinc-700">
                <Save size={17} /> Save last chat on this phone
              </button>
            )}
          </div>

          <footer className="flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-zinc-100 px-4 py-4 text-[13px] font-medium text-zinc-500 dark:border-zinc-800">
            {Object.keys(INFO).map((k) => <button key={k} className="hover:underline" onClick={() => setModal(k)}>{k}</button>)}
            <button className="hover:underline" onClick={() => setModal("crisis")}>Crisis help</button>
          </footer>
        </>
      )}

      {/* ---------- SEARCHING ---------- */}
      {screen === "searching" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
          <div className="flex gap-3">
            {[0, 1, 2].map((i) => <span key={i} className="search-dot h-4 w-4 rounded-full bg-[#5B1E7A]" style={{ animationDelay: `${i * 0.2}s` }} />)}
          </div>
          <h1 className="text-2xl font-extrabold">Looking for a stranger...</h1>
          <p className="text-sm text-zinc-500">{online === null ? "Connecting…" : `${online} people online`} · {region === "bangladesh" ? "Only Bangladesh 🇧🇩" : "Worldwide"}</p>
          <button onClick={() => { demoTimers.current.forEach(clearTimeout); socketRef.current?.emit("leave-queue"); setScreen("home"); }}
            className="rounded-full border border-zinc-300 px-8 py-3 font-bold dark:border-zinc-700">Cancel search</button>
        </div>
      )}

      {/* ---------- CHAT ---------- */}
      {screen === "chat" && (
        <>
          <header className="flex items-center gap-2 border-b border-zinc-100 px-3 py-3 dark:border-zinc-800">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${status === "Connected" ? "bg-[#28B45A]" : "bg-amber-500"}`} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">Stranger{strangerGender ? <span className={strangerGender === "female" ? "text-[#d6336c]" : "text-[#027eb5]"}> · {strangerGender === "female" ? "Female" : "Male"}</span> : ""} {country && <span title={country.name}>{country.flag}</span>}</p>
              <p className="truncate text-xs text-zinc-500">{status}</p>
            </div>
            <button onClick={nextChat} className={`rounded-full px-5 py-2 text-sm font-extrabold text-white transition ${nextArmed ? "bg-red-500" : "bg-[#5B1E7A]"}`}>
              {nextArmed ? "Sure?" : "Next"}
            </button>
            <div className="relative">
              <IconBtn label="Chat menu" onClick={() => setMenuOpen((v) => !v)}><MoreVertical size={21} /></IconBtn>
              {menuOpen && (
                <div className="fade-up absolute right-0 top-11 z-40 w-64 rounded-2xl border border-zinc-200 bg-white p-2 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
                  <MenuItem icon={<Flag size={17} />} label="Report stranger" onClick={() => { setMenuOpen(false); setReportOpen(true); }} />
                  <MenuItem icon={<Ban size={17} />} label="Block stranger (30 days)" onClick={() => { store.blockStranger(strangerIdRef.current); setMenuOpen(false); endChat(false); startSearch(); }} />
                  <MenuItem icon={<ImageDown size={17} />} label="Save chat as picture" onClick={saveAsPicture} />
                  <div className="border-t border-zinc-100 px-3 dark:border-zinc-800">
                    <Toggle label="Sound" value={settings.sound} onChange={(v) => updateSettings({ sound: v })} />
                    <Toggle label="Dark mode" value={settings.dark} onChange={(v) => updateSettings({ dark: v })} />
                    <Toggle label="Message alerts" value={settings.alerts} onChange={(v) => updateSettings({ alerts: v })} />
                  </div>
                  <MenuItem icon={<LogOut size={17} />} label="Leave chat" danger onClick={() => endChat(true)} />
                </div>
              )}
            </div>
          </header>

          <div ref={scrollRef} className="relative min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain bg-[#efeae2] px-4 py-4 [-webkit-overflow-scrolling:touch] dark:bg-[#0b141a]">
            {messages.map((m) =>
              m.from === "system" ? (
                <p key={m.id} className="mx-auto w-fit max-w-[92%] rounded-full bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">{m.text}</p>
              ) : (
                <div key={m.id} id={`msg-${m.id}`} className={`flex rounded-2xl transition-colors duration-500 ${m.from === "me" ? "justify-end" : "justify-start"} ${highlightId === m.id ? "bg-[#28B45A]/20" : ""}`}>
                  <div className="relative max-w-[82%]"
                    style={{ transform: swipeDx.id === m.id ? `translateX(${swipeDx.dx}px)` : undefined, transition: swipeDx.id === m.id ? "none" : "transform .18s" }}
                    onClick={() => setSelectedMsg(selectedMsg?.id === m.id ? null : m)}
                    onTouchStart={(e) => { swipeRef.current = { id: m.id, x: e.touches[0].clientX, dx: 0 }; longPressRef.current = setTimeout(() => setSelectedMsg(m), 450); }}
                    onContextMenu={(e) => { e.preventDefault(); setSelectedMsg(m); }}
                    onTouchMove={(e) => { if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null; } const sw = swipeRef.current; if (!sw || sw.id !== m.id) return; const dx = Math.max(0, Math.min(64, e.touches[0].clientX - sw.x)); sw.dx = dx; setSwipeDx({ id: m.id, dx }); }}
                    onTouchEnd={() => { if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null; } const sw = swipeRef.current; if (sw && sw.id === m.id && sw.dx > 44) { setReplyingTo(m); setSelectedMsg(null); } swipeRef.current = null; setSwipeDx({ id: "", dx: 0 }); }}>
                    <RudeBubble msg={m} onQuoteTap={(id) => { const el = document.getElementById(`msg-${id}`); if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); setHighlightId(id); setTimeout(() => setHighlightId(""), 1600); } }} />
                    {m.reaction && <span className="absolute -bottom-3 right-1 rounded-full bg-white px-1.5 text-sm shadow dark:bg-zinc-800">{m.reaction}</span>}
                  </div>
                </div>
              )
            )}
            {typing && (
              <div className="flex items-center gap-2 text-sm text-zinc-500">
                <span className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="typing-dot h-2 w-2 rounded-full bg-zinc-400" style={{ animationDelay: `${i * 0.15}s` }} />)}</span>
                Stranger is typing...
              </div>
            )}
            {floatEmoji && <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"><span className="animate-bounce text-7xl drop-shadow-lg">{floatEmoji}</span></div>}
            {friendPrompt && (
              <div className="fade-up mx-auto max-w-[92%] rounded-3xl border border-[#28B45A]/40 bg-green-50 p-4 text-center dark:bg-green-950/40">
                <Heart className="mx-auto text-[#28B45A]" />
                <p className="mt-1 font-bold">Not strangers anymore?</p>
                <p className="text-sm text-zinc-500">Stay in touch as friends? Both of you must say yes.</p>
                <div className="mt-3 flex justify-center gap-2">
                  <button className="rounded-full bg-[#28B45A] px-6 py-2 font-bold text-white" onClick={() => {
                    if (WS_URL) { socketRef.current?.emit("friend-yes"); setFriendPrompt(false); setFriendAsked(true); systemNotice("Waiting for stranger to say yes..."); }
                    else addFriend();
                  }}>Yes</button>
                  <button className="rounded-full border border-zinc-300 px-6 py-2 font-bold dark:border-zinc-700" onClick={() => { setFriendPrompt(false); setFriendAsked(true); }}>No</button>
                </div>
              </div>
            )}
          </div>

          {strangerLeft && (
            <div className="mx-4 mb-2 rounded-2xl bg-zinc-100 p-4 text-center dark:bg-zinc-800">
              <p className="text-sm font-semibold">Stranger has left the chat.</p>
              <button onClick={() => { setStrangerLeft(false); startSearch(); }} className="mt-3 rounded-full bg-[#28B45A] px-6 py-2.5 font-bold text-white">Find new stranger</button>
            </div>
          )}
          {selectedMsg && (
            <div className="mx-4 mb-2 flex items-center gap-2 rounded-2xl bg-zinc-100 px-3 py-2 dark:bg-zinc-800">
              <button onClick={() => { setReplyingTo(selectedMsg); setSelectedMsg(null); }} className="shrink-0 rounded-full bg-[#5B1E7A] px-4 py-1.5 text-sm font-bold text-white">Reply</button>
              <span className="flex gap-1">{EMOJIS.map((e) => <button key={e} onClick={() => react(e, selectedMsg)} className="rounded-full p-1 text-xl transition hover:scale-125">{e}</button>)}</span>
              <button onClick={() => setSelectedMsg(null)} className="ml-auto shrink-0 px-2 text-sm font-bold text-zinc-500">✕</button>
            </div>
          )}
          {replyingTo && (
            <div className="mx-4 mb-2 flex items-center gap-2 rounded-2xl border-l-4 border-[#28B45A] bg-zinc-100 px-3 py-2 text-sm dark:bg-zinc-800">
              <span className="min-w-0 flex-1 truncate"><span className="font-bold">Replying to {replyingTo.from === "me" ? "yourself" : "stranger"}: </span>{replyingTo.text}</span>
              <button onClick={() => setReplyingTo(null)} className="shrink-0 px-2 font-bold text-zinc-500">✕</button>
            </div>
          )}

          <div className="border-t border-zinc-100 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 dark:border-zinc-800">
            <div className="flex items-end gap-2">
              <textarea value={input} rows={1}
                onChange={(e) => { setInput(e.target.value); socketRef.current?.emit("typing", e.target.value.length > 0); }}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder={cooldown ? `Wait ${cooldown}s...` : "Type a message..."}
                className="max-h-28 flex-1 resize-none rounded-3xl border border-zinc-300 bg-white px-4 py-3 text-[15px] outline-none focus:border-[#5B1E7A] dark:border-zinc-700 dark:bg-zinc-800" />
              <button onClick={send} disabled={!input.trim() || cooldown > 0} aria-label="Send"
                className="shrink-0 rounded-full bg-[#28B45A] p-3.5 text-white shadow transition enabled:active:scale-95 disabled:opacity-40"><Send size={20} /></button>
            </div>
            <p className="mt-1 text-right text-[11px] text-zinc-400">{input.length}/500</p>
          </div>
        </>
      )}

      {/* ---------- SAVED ---------- */}
      {screen === "saved" && (
        <SubScreen title="Saved chats" onBack={() => setScreen("home")}>
          <p className="text-sm text-zinc-500">Stored only on this phone. Auto-deleted after 24 hours. Max 5 saves per day.</p>
          {saved.length === 0 && <p className="mt-8 text-center text-zinc-400">No saved chats yet.</p>}
          {saved.map((c) => (
            <div key={c.id} className="mt-4 rounded-3xl border border-zinc-200 p-4 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-zinc-500">{new Date(c.ts).toLocaleString()}</p>
                <button aria-label="Delete saved chat" className="p-1 text-red-500" onClick={() => { store.deleteSavedChat(c.id); setSaved(store.loadSavedChats()); }}><Trash2 size={17} /></button>
              </div>
              <div className="mt-2 space-y-1 text-sm">
                {c.messages.slice(0, 20).map((m) => <p key={m.id}><b>{m.from === "me" ? "You" : "Stranger"}:</b> {m.text}</p>)}
              </div>
            </div>
          ))}
          {saved.length > 0 && <button className="mt-6 w-full rounded-full border border-red-300 py-3 font-bold text-red-500" onClick={() => { store.deleteAllSavedChats(); setSaved([]); }}>Delete all</button>}
        </SubScreen>
      )}

      {/* ---------- FRIENDS ---------- */}
      {screen === "friends" && (
        <SubScreen title="Friends" onBack={() => setScreen("home")}>
          {friends.length === 0 && <p className="mt-8 text-center text-zinc-400">No friends yet. Chat with a stranger — after 10 messages each, you can become friends.</p>}
          {friends.map((f) => (
            <div key={f.id} className="mt-3 flex items-center gap-3 rounded-3xl border border-zinc-200 p-4 dark:border-zinc-800">
              <span className={`h-3 w-3 rounded-full ${f.online ? "bg-[#28B45A]" : "bg-zinc-300"}`} />
              <input value={f.nickname} aria-label="Friend nickname"
                onChange={(e) => { const next = friends.map((x) => x.id === f.id ? { ...x, nickname: e.target.value } : x); setFriends(next); store.saveFriends(next); }}
                className="min-w-0 flex-1 bg-transparent font-bold outline-none" />
              <button disabled={!f.online} className="rounded-full bg-[#5B1E7A] px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
                onClick={() => { setNotice(`Invite sent to ${f.nickname}.`); setTimeout(() => { setNotice(""); startSearch(); }, 900); }}>
                Invite
              </button>
            </div>
          ))}
          <div className="mt-8 rounded-3xl border border-zinc-200 p-4 dark:border-zinc-800">
            <h3 className="font-bold">Backup code</h3>
            <p className="mt-1 text-sm text-zinc-500">Move your friends list to another phone or browser.</p>
            <button className="mt-3 flex items-center gap-2 rounded-full border border-zinc-300 px-4 py-2 text-sm font-bold dark:border-zinc-700"
              onClick={() => setBackupCode(store.exportBackupCode())}><Copy size={15} /> Show my code</button>
            {backupCode && <textarea readOnly value={backupCode} rows={3} className="mt-2 w-full break-all rounded-2xl bg-zinc-100 p-3 text-xs dark:bg-zinc-800" onFocus={(e) => e.target.select()} />}
            <p className="mt-4 text-sm font-bold">I have a code</p>
            <textarea value={importCode} onChange={(e) => setImportCode(e.target.value)} rows={2} placeholder="Paste backup code"
              className="mt-1 w-full rounded-2xl border border-zinc-300 p-3 text-xs dark:border-zinc-700 dark:bg-zinc-900" />
            <button className="mt-2 rounded-full bg-[#28B45A] px-5 py-2 text-sm font-bold text-white"
              onClick={() => { if (store.importBackupCode(importCode)) { setFriends(store.loadFriends()); setNotice("Friends restored."); } else setNotice("That code did not work."); setTimeout(() => setNotice(""), 3000); }}>
              Restore friends
            </button>
          </div>
        </SubScreen>
      )}

      {/* ---------- MODALS ---------- */}
      {modal && INFO[modal] && (
        <Modal title={INFO[modal].title} onClose={() => setModal(null)}>
          <div className="space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
            {INFO[modal].body.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </Modal>
      )}
      {modal === "settings" && (
        <Modal title="Settings" onClose={() => setModal(null)}>
          <Toggle label="Sound" value={settings.sound} onChange={(v) => updateSettings({ sound: v })} />
          <Toggle label="Message alerts" value={settings.alerts} onChange={(v) => updateSettings({ alerts: v })} />
          <Toggle label="Dark mode" value={settings.dark} onChange={(v) => updateSettings({ dark: v })} />
          <button className="mt-3 text-sm text-zinc-400 underline" onClick={() => { setModal(null); setScreen("ban"); }}>Preview ban screen (demo)</button>
        </Modal>
      )}
      {modal === "crisis" && <CrisisModal onClose={() => setModal(null)} />}
      {reportOpen && (
        <Modal title="Report stranger" onClose={() => setReportOpen(false)}>
          <p className="mb-3 text-sm text-zinc-500">This ends the chat and finds a new stranger. The last 50 messages are sent for review.</p>
          <div className="space-y-2">
            {["Spam or scam", "Bot or AI", "Abuse or harassment", "Underage or unsafe"].map((r) => (
              <button key={r} onClick={() => report(r)} className="w-full rounded-2xl border border-zinc-200 py-3 font-bold transition hover:border-red-400 hover:text-red-500 dark:border-zinc-700">{r}</button>
            ))}
          </div>
        </Modal>
      )}
    </main>
  );
}

function IconBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return <button aria-label={label} title={label} onClick={onClick} className="rounded-full p-2.5 transition hover:bg-zinc-100 dark:hover:bg-zinc-800">{children}</button>;
}
function MenuItem({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 ${danger ? "text-red-500" : ""}`}>
      {icon} {label}
    </button>
  );
}
function SubScreen({ title, onBack, children }: { title: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <>
      <header className="flex items-center gap-3 px-4 py-4">
        <button onClick={onBack} className="rounded-full border border-zinc-300 px-4 py-1.5 text-sm font-bold dark:border-zinc-700">← Back</button>
        <h1 className="text-lg font-extrabold">{title}</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 [-webkit-overflow-scrolling:touch]">{children}</div>
    </>
  );
}
function RudeBubble({ msg, onQuoteTap }: { msg: Msg; onQuoteTap?: (id: string) => void }) {
  const [show, setShow] = useState(false);
  const mine = msg.from === "me";
  const cls = mine
    ? "rounded-2xl rounded-tr-sm bg-[#d9fdd3] text-zinc-900 dark:bg-[#005c4b] dark:text-zinc-50"
    : "rounded-2xl rounded-tl-sm bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50";
  const quote = msg.replyTo && (
    <button onClick={(e) => { e.stopPropagation(); onQuoteTap?.(msg.replyTo!.id); }}
      className={`mb-1.5 block w-full rounded-lg border-l-4 px-2.5 py-1.5 text-left ${mine ? "border-[#06cf9c] bg-black/5 dark:bg-black/25" : "border-[#53bdeb] bg-zinc-100 dark:bg-zinc-700/60"}`}>
      <span className={`block text-xs font-bold ${mine ? "text-[#008069] dark:text-[#06cf9c]" : "text-[#027eb5] dark:text-[#53bdeb]"}`}>{msg.replyTo.from === "me" ? "You" : "Stranger"}</span>
      <span className="block max-w-[240px] truncate text-[13px] opacity-80">{msg.replyTo.text}</span>
    </button>
  );
  if (msg.rude && !show) {
    return (
      <button onClick={() => setShow(true)} className={`${cls} relative px-3 py-2 text-left text-[15px] shadow-sm`}>
        {quote}
        <span className="blur-rude">{msg.text}</span>
        <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold">Rude words · Tap to see</span>
      </button>
    );
  }
  return <div className={`${cls} whitespace-pre-wrap break-words px-3 py-2 text-[15px] shadow-sm`}>{quote}{msg.text}</div>;
}
function CrisisModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="You are not alone 🤍" onClose={onClose}>
      <div className="space-y-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
        <p>If you feel unsafe or overwhelmed, please reach out right now:</p>
        <p className="rounded-2xl bg-zinc-100 p-4 dark:bg-zinc-800"><b>Emergency:</b> <a className="font-extrabold text-[#28B45A]" href="tel:999">999</a></p>
        <p className="rounded-2xl bg-zinc-100 p-4 dark:bg-zinc-800"><b>Kaan Pete Roi</b> (emotional support):<br /><a className="font-extrabold text-[#28B45A]" href="tel:+8809612119911">+880 9612-119911</a></p>
        <p>Talking to a trusted person near you can help too. Your safety matters more than any chat.</p>
      </div>
    </Modal>
  );
}
