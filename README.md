# Real-Time Collaborative Editor

A mini Google Docs: open the same link, type together, and see each other's changes and cursors live.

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
