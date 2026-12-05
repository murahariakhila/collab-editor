# Real-Time Collaborative Editor

A mini Google Docs: open the same link, type together, and see each other's changes and cursors live.

## Contents

- [Overview](#overview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [How it works](#how-it-works)
- [Socket events](#socket-events)
- [Design decisions](#design-decisions)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)

## Overview

When several people edit one document, sending the whole text on every keystroke lets one person's copy overwrite another's. This project solves that by sharing only the **changes** and merging them with Yjs, a CRDT (Conflict-free Replicated Data Type) library.

## Features

- **Live sync** between everyone in the same document
- **Conflict-free editing** with Yjs, so simultaneous edits are merged
- **Separate documents** by link (`?doc=name`)
- **Names and coloured cursors** for the people in a document
- **Saved documents** in MongoDB Atlas

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, CodeMirror 6 |
| Backend | Node.js, Express |
| Real-time | Socket.IO |
| Merging and presence | Yjs, y-codemirror.next, y-protocols |
| Database | MongoDB Atlas, Mongoose |

## How it works

```mermaid
flowchart LR
    A[Browser A] <-->|Socket.IO| S[Node server]
    B[Browser B] <-->|Socket.IO| S
    S <-->|load and save| D[(MongoDB Atlas)]
```

1. Opening a link joins the **room** for that document.
2. The server loads the document and sends it to the browser.
3. Each edit becomes a small **Yjs update**, which the server merges and passes to the others in the room.
4. The document is saved 1 second after typing pauses.
5. Names and cursor positions are shared as **awareness** data and are not saved.

## Socket events

| Event | Direction | Data | Purpose |
|---|---|---|---|
| `join` | Client to server | document name, client ID | Enter a document's room |
| `sync` | Server to client | full Yjs state | Load the document on joining |
| `update` | Both | Yjs update | Share and merge edits |
| `awareness` | Both | name, colour, cursor | Show who is where |
| `user-joined` | Server to others | none | Ask others to resend their presence |
| `user-left` | Server to others | client ID | Remove a user's name and cursor |

## Data model

Each document is one record in MongoDB:

| Field | Type | Meaning |
|---|---|---|
| `_id` | String | Document name from the link |
| `data` | Buffer | The Yjs document in binary form |

## Design decisions

| Choice | Reason |
|---|---|
| **Yjs** instead of sending plain text | Simultaneous edits are merged instead of overwritten |
| **Socket.IO** instead of repeated HTTP requests | The server can push changes at once, and clients reconnect automatically |
| **Rooms** | Edits reach only people in the same document |
| **CodeMirror** instead of a textarea | It can draw other users' cursors and works with Yjs |
| **Delayed saving** | Waiting for a 1 second pause avoids a database write on every keystroke |
| **Awareness kept separate** | Cursor positions are temporary and do not need storing |

## Project structure

```
collab-editor/
├── client/
│   └── src/
│       ├── App.jsx      # editor, sync, names and cursors
│       └── App.css      # styles
└── server/
    └── index.js         # sockets, rooms, saving
```

## Run it locally

### Requirements

- Node.js 20.19+ or 22.12+
- A MongoDB Atlas cluster (the free option is enough)

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/collab-editor.git
cd collab-editor
```

### 2. Set up the server

```bash
cd server
npm install
```

Create `server/.env`:

```
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster-address>/collab-editor
```

In Atlas, add your IP address under Network Access. Then start the server:

```bash
npm start
```

### 3. Set up the client

In a second terminal, from the `collab-editor` folder:

```bash
cd client
npm install
npm run dev
```

### 4. Try it

Open `http://localhost:5173/?doc=test` in two windows and enter a different name in each.

## Configuration

| Variable | Used by | Default |
|---|---|---|
| `MONGODB_URI` | Server | none (required) |
| `PORT` | Server | `8000` |
| `CLIENT_URL` | Server | `http://localhost:5173` |
| `VITE_SERVER_URL` | Client | `http://localhost:8000` |

## Testing

Manual checks to run after making changes:

| Test | Expected result |
|---|---|
| Open the same document in two windows and type | Text appears in both |
| Open a different document in a third window | It stays unaffected |
| Stop the server, edit both windows, restart it without refreshing | Both sets of edits are kept |
| Close all windows, restart the server, reopen | The text is still there |
| Enter two different names | Both names and the other cursor appear |
| Close one window | That name disappears |

## Troubleshooting

| Problem | What to try |
|---|---|
| `Cannot GET /` on port 8000 | Expected. Open the client on port 5173 |
| `ERR_CONNECTION_REFUSED` | Check that the server or client is still running |
| `MongoDB connection failed` | Check `server/.env`, and add your current IP in Atlas Network Access |
| `Missing script` | Make sure you are in the right folder (`client` or `server`) |
| Editor loads but does not sync | Check that the server is running on port 8000 |

## Limitations

- No login: anyone who can reach the app and knows a document name can edit it
- Not hosted online yet
- Edits made within a second of the server stopping may not be saved unless an open tab reconnects
- Plain text only, with no rich formatting

## Future improvements

- User accounts and document permissions
- Rich text formatting
- A page listing all documents
- Online deployment

## What I learned

Real-time communication with WebSockets, rooms, conflict-free data types (CRDTs), presence, and saving data in MongoDB.

*Built as a step-by-step learning project with AI guidance.*
