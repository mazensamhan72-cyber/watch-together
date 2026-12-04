const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const path = require("path");

const app = express();
const server = http.createServer(app);
const allowedOrigins = String(process.env.CLIENT_ORIGIN || "")
  .split(",").map(x => x.trim()).filter(Boolean);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins.length ? allowedOrigins : true,
    methods: ["GET", "POST"],
    credentials: true
  }
});
const rooms = new Map();

app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req, res) => res.json({ ok: true }));
app.get("/rtc-config", (_req, res) => {
  const iceServers = [{ urls: "stun:stun.l.google.com:19302" }];
  const turnUrls = String(process.env.TURN_URLS || "").split(",").map(x => x.trim()).filter(Boolean);
  if (turnUrls.length && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
    iceServers.push({ urls: turnUrls, username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL });
  }
  res.json({ iceServers, turnConfigured: iceServers.length > 1 });
});

function code() {
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}
function roomUsers(room) {
  return [...(rooms.get(room)?.values() || [])].map(u => ({ id: u.id, name: u.name }));
}

io.on("connection", socket => {
  socket.on("room:create", ({ name }, cb = () => {}) => {
    let room;
    do { room = code(); } while (rooms.has(room));
    rooms.set(room, new Map());
    joinRoom(room, name, cb);
  });

  socket.on("room:join", ({ room, name }, cb = () => {}) => {
    room = String(room || "").trim().toUpperCase();
    if (!rooms.has(room)) return cb({ ok: false, error: "ROOM_NOT_FOUND" });
    joinRoom(room, name, cb);
  });

  function joinRoom(room, name, cb) {
    const users = rooms.get(room);
    if (users.size >= 10) return cb({ ok: false, error: "ROOM_FULL" });
    const cleanName = String(name || "Guest").trim().slice(0, 24) || "Guest";
    users.set(socket.id, { id: socket.id, name: cleanName });
    socket.join(room);
    socket.data.room = room;
    cb({ ok: true, room, users: roomUsers(room), state: rooms.get(room).state || null });
    io.to(room).emit("room:users", roomUsers(room));
    socket.to(room).emit("room:peer-joined", { id: socket.id, name: cleanName });
  }

  socket.on("movie:set", ({ url, title }) => {
    const room = socket.data.room;
    if (!room || !rooms.has(room)) return;
    const payload = { url: String(url || ""), title: String(title || "Now playing") };
    rooms.get(room).state = { ...(rooms.get(room).state || {}), ...payload, time: 0, paused: true, updatedAt: Date.now() };
    io.to(room).emit("movie:set", payload);
  });

  socket.on("playback:control", data => {
    const room = socket.data.room;
    if (!room || !rooms.has(room)) return;
    const safe = {
      action: ["play", "pause", "seek"].includes(data?.action) ? data.action : "pause",
      time: Number.isFinite(Number(data?.time)) ? Math.max(0, Number(data.time)) : 0
    };
    rooms.get(room).state = { ...(rooms.get(room).state || {}), time: safe.time, paused: safe.action !== "play", updatedAt: Date.now() };
    socket.to(room).emit("playback:control", safe);
  });

  socket.on("chat:message", ({ message }) => {
    const room = socket.data.room;
    if (!room || !rooms.has(room)) return;
    const user = rooms.get(room).get(socket.id);
    const text = String(message || "").trim().slice(0, 500);
    if (user && text) io.to(room).emit("chat:message", { name: user.name, message: text, at: Date.now() });
  });

  // WebRTC signaling: offer/answer/ICE is forwarded only to the intended room peer.
  socket.on("voice:ready", () => {
    const room = socket.data.room;
    if (room && rooms.has(room)) socket.to(room).emit("voice:ready", { id: socket.id });
  });

  socket.on("voice:signal", ({ to, signal }) => {
    const room = socket.data.room;
    if (!room || !rooms.has(room) || !to) return;
    const target = io.sockets.sockets.get(to);
    if (!target || target.data.room !== room) return;
    io.to(to).emit("voice:signal", { from: socket.id, signal });
  });

  socket.on("disconnect", () => {
    const room = socket.data.room;
    if (!room || !rooms.has(room)) return;
    rooms.get(room).delete(socket.id);
    io.to(room).emit("room:users", roomUsers(room));
    io.to(room).emit("room:peer-left", { id: socket.id });
    if (rooms.get(room).size === 0) rooms.delete(room);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, "0.0.0.0", () => console.log(`Watch Together running on port ${PORT}`));
