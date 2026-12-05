import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import * as Y from "yjs";
import { Awareness, encodeAwarenessUpdate, applyAwarenessUpdate, removeAwarenessStates } from "y-protocols/awareness";
import { EditorView, minimalSetup } from "codemirror";
import { keymap } from "@codemirror/view";
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next";
import "./App.css";

const socket = io(import.meta.env.VITE_SERVER_URL || "http://localhost:8000");
const docId = new URLSearchParams(window.location.search).get("doc") || "home";
const ydoc = new Y.Doc();
const ytext = ydoc.getText("content");
const awareness = new Awareness(ydoc); // who is here and where their cursor is

const colors = ["#e11d48", "#2563eb", "#16a34a", "#9333ea", "#ea580c"];
const color = colors[Math.floor(Math.random() * colors.length)];
const name = window.prompt("Your name?") || "Guest";
awareness.setLocalStateField("user", { name, color, colorLight: color + "33" });

function App() {
  const editorRef = useRef(null);
  const [users, setUsers] = useState([]);

  useEffect(() => {
    const view = new EditorView({
      doc: ytext.toString(),
      extensions: [keymap.of(yUndoManagerKeymap), minimalSetup, EditorView.lineWrapping, yCollab(ytext, awareness)],
      parent: editorRef.current,
    });

    // document changes
    const send = (update, origin) => {
      if (origin !== "remote") socket.emit("update", update);
    };
    const receive = (update) => Y.applyUpdate(ydoc, new Uint8Array(update), "remote");

    // names and cursors
    const sendMe = () => socket.emit("awareness", encodeAwarenessUpdate(awareness, [ydoc.clientID]));
    const onAwareness = ({ added, updated, removed }, origin) => {
      setUsers([...awareness.getStates()].filter(([, s]) => s.user).map(([id, s]) => ({ id, ...s.user })));
      if (origin !== "remote" && [...added, ...updated, ...removed].includes(ydoc.clientID)) sendMe();
    };
    const receiveAwareness = (update) => applyAwarenessUpdate(awareness, new Uint8Array(update), "remote");
    const userLeft = (id) => removeAwarenessStates(awareness, [id], "remote");

    const join = () => socket.emit("join", docId, ydoc.clientID);
    const sync = (update) => {
      receive(update);
      socket.emit("update", Y.encodeStateAsUpdate(ydoc));
      awareness.setLocalStateField("user", awareness.getLocalState().user); // announce myself
    };

    ydoc.on("update", send);
    awareness.on("update", onAwareness);
    socket.on("sync", sync);
    socket.on("update", receive);
    socket.on("awareness", receiveAwareness);
    socket.on("user-joined", sendMe);
    socket.on("user-left", userLeft);
    socket.on("connect", join);
    if (socket.connected) join();

    return () => {
      view.destroy();
      ydoc.off("update", send);
      awareness.off("update", onAwareness);
      socket.off("sync", sync);
      socket.off("update", receive);
      socket.off("awareness", receiveAwareness);
      socket.off("user-joined", sendMe);
      socket.off("user-left", userLeft);
      socket.off("connect", join);
    };
  }, []);

  return (
    <div className="page">
      <h1>Document: {docId}</h1>
      <p>
        {users.map((u) => (
          <span key={u.id} className="user" style={{ background: u.color }}>{u.name}</span>
        ))}
      </p>
      <div ref={editorRef} className="editor" />
    </div>
  );
}

export default App;