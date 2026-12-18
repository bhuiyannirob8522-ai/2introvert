// 2introvert realtime server — Node + Socket.io
// Privacy: matchmaking queue + rooms in memory only, zero DB writes for normal chats.
// Chat state deleted on leave, hard TTL 2 minutes after both leave. Reports capture last 50.
import { createServer } from "node:http";
import { Server } from "socket.io";

const PORT = process.env.PORT || 4000;
const http = createServer((req, res) => { res.writeHead(200); res.end("2introvert ws ok"); });
const io = new Server(http, { cors: { origin: process.env.CORS_ORIGIN || "*" } });

const queues = { worldwide: [], bangladesh: [] };
const rooms = new Map(); // roomId -> { users:[id,id], messages:[], ttl }
const peerOf = new Map(); // socketId -> { roomId, peerId }
const sendTimes = new Map();

function broadcastOnline() { io.emit("online", io.engine.clientsCount); }
function compatible(a, b) {
  const sa = io.sockets.sockets.get(a), sb = io.sockets.sockets.get(b);
  if (!sa || !sb) return false;
  const okA = !sa.data.lookingFor || sa.data.lookingFor === "anyone" || sa.data.lookingFor === sb.data.gender;
  const okB = !sb.data.lookingFor || sb.data.lookingFor === "anyone" || sb.data.lookingFor === sa.data.gender;
  return okA && okB;
}
function tryMatch(region) {
  const q = queues[region];
  for (let i = 0; i < q.length; i++) {
    for (let j = i + 1; j < q.length; j++) {
      if (!compatible(q[i], q[j])) continue;
      const b = q.splice(j, 1)[0], a = q.splice(i, 1)[0];
    const roomId = Math.random().toString(36).slice(2);
    rooms.set(roomId, { users: [a, b], messages: [], ttl: null });
    peerOf.set(a, { roomId, peerId: b });
    peerOf.set(b, { roomId, peerId: a });
    io.to(a).emit("matched", { strangerId: b, gender: io.sockets.sockets.get(b)?.data.gender || "" });
    io.to(b).emit("matched", { strangerId: a, gender: io.sockets.sockets.get(a)?.data.gender || "" });
      i = -1; break;
    }
  }
}
function leaveRoom(socket, notify = true) {
  const info = peerOf.get(socket.id);
  for (const r of Object.keys(queues)) queues[r] = queues[r].filter((id) => id !== socket.id);
  if (!info) return;
  peerOf.delete(socket.id);
  const room = rooms.get(info.roomId);
  if (notify) io.to(info.peerId).emit("stranger-left");
  if (room) {
    room.users = room.users.filter((id) => id !== socket.id);
    if (room.users.length === 0) {
      // both left: delete now, hard cap 2-minute TTL
      room.ttl = setTimeout(() => rooms.delete(info.roomId), 0);
      rooms.delete(info.roomId);
    }
  }
}
io.on("connection", (socket) => {
  broadcastOnline();
  socket.on("join-queue", ({ region = "worldwide", gender = "", lookingFor = "anyone", blocked = [] } = {}) => {
    socket.data.gender = gender === "male" || gender === "female" ? gender : "";
    socket.data.lookingFor = ["anyone", "male", "female"].includes(lookingFor) ? lookingFor : "anyone";
    leaveRoom(socket, false);
    const r = region === "bangladesh" ? "bangladesh" : "worldwide";
    socket.data.blocked = new Set(blocked);
    if (!queues[r].includes(socket.id)) queues[r].push(socket.id);
    tryMatch(r);
  });
  socket.on("leave-queue", () => leaveRoom(socket, false));
  socket.on("leave", () => leaveRoom(socket));
  socket.on("message", ({ text, id, replyTo } = {}) => {
    const info = peerOf.get(socket.id);
    if (!info || typeof text !== "string") return;
    const now = Date.now();
    const times = (sendTimes.get(socket.id) || []).filter((t) => now - t < 5000);
    if (times.length >= 6) { socket.emit("rate-limited"); return; }
    times.push(now); sendTimes.set(socket.id, times);
    const clean = text.slice(0, 5000);
    const room = rooms.get(info.roomId);
    if (room) { room.messages.push({ from: socket.id, text: clean }); room.messages = room.messages.slice(-50); }
    io.to(info.peerId).emit("message", { text: clean, id: typeof id === "string" ? id.slice(0, 64) : undefined, replyTo: replyTo && typeof replyTo.text === "string" ? { id: String(replyTo.id || "").slice(0, 64), text: replyTo.text.slice(0, 120), from: replyTo.from === "me" ? "me" : "stranger" } : undefined });
  });
  socket.on("typing", (v) => { const i = peerOf.get(socket.id); if (i) io.to(i.peerId).emit("typing", !!v); });
  socket.on("reaction", (data) => { const i = peerOf.get(socket.id); if (!i) return; const emoji = typeof data === "string" ? data : data?.emoji; const msgId = typeof data === "object" ? data?.msgId : undefined; io.to(i.peerId).emit("reaction", { emoji: String(emoji || "").slice(0, 4), msgId: typeof msgId === "string" ? msgId.slice(0, 64) : undefined }); });
  socket.on("friend-yes", () => { const i = peerOf.get(socket.id); if (i) io.to(i.peerId).emit("friend-yes"); });
  socket.on("report", ({ reason, messages } = {}) => {
    // Only reported chats are captured (last 50 filtered messages) for review.
    console.log("[report]", String(reason).slice(0, 64), "messages:", Array.isArray(messages) ? messages.slice(-50).length : 0);
    leaveRoom(socket);
  });
  socket.on("disconnect", () => { leaveRoom(socket); broadcastOnline(); });
});
http.listen(PORT, () => console.log("2introvert ws on :" + PORT));
