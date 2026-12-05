require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const Y = require("yjs");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_URL || "http://localhost:5173" } });
const PORT = process.env.PORT || 8000;

const Document = mongoose.model("Document", new mongoose.Schema({ _id: String, data: Buffer }));
const documents = new Map(); // docId -> promise of a Yjs document
const timers = new Map();

async function loadDocument(docId) {
  const ydoc = new Y.Doc();
  const saved = await Document.findById(docId);
  if (saved?.data) Y.applyUpdate(ydoc, saved.data);
  return ydoc;
}

function getDocument(docId) {
  if (!documents.has(docId)) {
    const loading = loadDocument(docId).catch((error) => {
      documents.delete(docId); // allow a retry
      throw error;
    });
    documents.set(docId, loading);
  }
  return documents.get(docId);
}

// save 1 second after the typing pauses
function saveLater(docId, ydoc) {
  clearTimeout(timers.get(docId));
  timers.set(docId, setTimeout(async () => {
    try {
      const data = Buffer.from(Y.encodeStateAsUpdate(ydoc));
      await Document.findByIdAndUpdate(docId, { data }, { upsert: true });
      console.log("Saved:", docId);
    } catch (error) {
      console.log("Save failed:", error.message);
    }
  }, 1000));
}

io.on("connection", (socket) => {
  socket.on("join", async (docId, clientId) => {
    try {
      const ydoc = await getDocument(docId);
      socket.join(docId);
      socket.data.docId = docId;
      socket.data.clientId = clientId;
      socket.emit("sync", Y.encodeStateAsUpdate(ydoc));
      socket.to(docId).emit("user-joined");
    } catch (error) {
      console.log("Load failed:", error.message);
    }
  });

  socket.on("update", async (update) => {
    const docId = socket.data.docId;
    if (!docId) return;
    const ydoc = await getDocument(docId);
    Y.applyUpdate(ydoc, update);
    socket.to(docId).emit("update", update);
    saveLater(docId, ydoc);
  });

  // pass names and cursor positions to others (not saved)
  socket.on("awareness", (update) => {
    if (socket.data.docId) socket.to(socket.data.docId).emit("awareness", update);
  });

  socket.on("disconnect", () => {
    if (socket.data.docId) socket.to(socket.data.docId).emit("user-left", socket.data.clientId);
  });
});

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("Connected to MongoDB");
    server.listen(PORT, () => console.log(`Server on http://localhost:${PORT}`));
  })
  .catch((error) => console.log("MongoDB connection failed:", error.message));