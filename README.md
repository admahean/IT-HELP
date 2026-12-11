<<<<<<< HEAD
# IT Helpdesk Assistant (MERN + RAG AI)

A full-stack **IT Helpdesk Assistant** built with **MongoDB, Express.js, React, Node.js**, JWT authentication, role-based access control, in-app notifications, and **Retrieval-Augmented Generation (RAG)** AI troubleshooting.

---

## Features

- **Role-Based Access Control (JWT + bcryptjs)**:
  - **Admin**: View all tickets, assign tickets to IT staff, add/manage support staff and users, monitor staff workload, upload/delete Knowledge Base guides, view organization-wide dashboard stats.
  - **IT Support Staff**: View assigned tickets, accept tickets, update ticket status (`Open`, `Assigned`, `In Progress`, `Pending`, `Resolved`, `Closed`), add troubleshooting notes, submit resolutions.
  - **Employee**: Register and log in, create support tickets with optional file attachments, track ticket status and activity timeline, chat with the AI Troubleshooting Assistant, escalate unresolved issues to tickets.
- **RAG AI Troubleshooting Assistant**:
  - Upload `.pdf` and `.txt` troubleshooting guides (Admin).
  - Automatic text extraction (`pdf-parse`), overlapping chunking, embedding generation, and vector retrieval.
  - Grounded troubleshooting answers with **real source document references** (never fabricates citations), resolution confirmation prompt, and one-click ticket escalation.
  - Works out-of-the-box in **clearly labelled Demo Mode** (local TF-IDF + cosine similarity) when no external API key is configured, and supports **Google Gemini**, **OpenAI**, **Groq**, **MongoDB Vector / Atlas Vector Search**, and **Pinecone**.
- **Dashboard & Notifications**:
  - Ticket summary cards, status & priority charts, recent activity feed, and real-time in-app notification bell.

---

## Project Structure

```text
Helpdesk_assist/
├── backend/
│   ├── config/          # DB & AI/RAG config validation
│   ├── controllers/     # Auth, Ticket, Staff, AI, Knowledge, Dashboard, Notifications
│   ├── middleware/      # JWT auth, RBAC, Multer uploads, error handler
│   ├── models/          # User, Ticket, KnowledgeDocument, KnowledgeChunk, TicketActivity, Notification
│   ├── routes/          # Express REST API routes
│   ├── scripts/         # Seed script & API verification script
│   ├── services/        # RAG, LLM, Embedding, Vector DB, Notification services
│   ├── uploads/         # Uploaded ticket attachments & knowledge docs
│   ├── utils/           # Async handler & text/chunk/TF-IDF processor
│   ├── app.js
│   ├── server.js
│   └── .env.example
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/  # Layout, ProtectedRoute, StatusBadge
│   │   ├── context/     # AuthContext, ToastContext
│   │   ├── pages/       # Login, Register, Dashboard, Tickets, CreateTicket, TicketDetail, AI, KB, Staff
│   │   ├── services/    # Axios client
│   │   ├── App.js
│   │   └── index.js
│   ├── netlify.toml
│   ├── vercel.json
│   └── .env.example
├── render.yaml
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (tested with v20.18.0) and **npm**
- **MongoDB** (Local Community Server or MongoDB Atlas cloud cluster)

---

## Installation & Setup

### 1. Clone / Open the Project

```bash
cd Helpdesk_assist
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env`:

```bash
cp .env.example .env
```

Edit `backend/.env` with your database URI and JWT secret:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/it_helpdesk_assistant
JWT_SECRET=replace_with_a_strong_32_plus_char_secret
JWT_EXPIRES_IN=7d

# Leave as "demo" until you add an API key
AI_PROVIDER=demo
EMBEDDING_PROVIDER=demo
VECTOR_DB=mongodb
```

### 3. Frontend Setup

```bash
cd ../frontend
npm install
cp .env.example .env
```

---

## How to Obtain External API Keys (Optional)

You can run the full app in **Demo Mode** without any API keys. When ready for live LLM/cloud vector integrations:

1. **MongoDB Atlas (Cloud Database)**:
   - Sign in at https://www.mongodb.com/atlas, create a free M0 cluster, create a database user, whitelist your IP (or `0.0.0.0/0` for Render/Railway), and copy the connection string into `MONGODB_URI`.
2. **Google Gemini (LLM + Embeddings)**:
   - Visit https://aistudio.google.com/apikey, click **Create API Key**, and set:
     `AI_PROVIDER=gemini`, `EMBEDDING_PROVIDER=gemini`, `GEMINI_API_KEY=your_key`.
3. **OpenAI (LLM + Embeddings)**:
   - Visit https://platform.openai.com/api-keys, create a secret key, and set:
     `AI_PROVIDER=openai`, `EMBEDDING_PROVIDER=openai`, `OPENAI_API_KEY=your_key`.
4. **Groq (Fast LLM Inference)**:
   - Visit https://console.groq.com/keys, create an API key, and set:
     `AI_PROVIDER=groq`, `GROQ_API_KEY=your_key` (keep `EMBEDDING_PROVIDER=demo`, `gemini`, or `openai`).
5. **Pinecone (Optional Cloud Vector DB)**:
   - Visit https://app.pinecone.io/, create a serverless index matching your embedding dimensions (`768` for Gemini `text-embedding-004`, `1536` for OpenAI `text-embedding-3-small`, `256` for `demo`), and set `VECTOR_DB=pinecone`, `PINECONE_API_KEY`, and `PINECONE_INDEX_HOST`.

---

## Running Locally

### Seed Sample Users & IT Troubleshooting Guides (Optional)

Make sure MongoDB is running, then from `backend/`:

```bash
npm run seed
```

Seeded test accounts (Password: `Password123!`):
- **Admin**: `admin@helpdesk.local`
- **IT Support Staff**: `staff@helpdesk.local`
- **Employee**: `employee@helpdesk.local`

### Start Backend & Frontend

Terminal 1 (Backend):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend):
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## REST API & Postman Testing Guide

Base URL: `http://localhost:5000/api`

1. **Register / Login**:
   - `POST /api/auth/register` — `{ "name": "Jane Doe", "email": "jane@company.com", "password": "Password123!", "department": "HR" }`
   - `POST /api/auth/login` — `{ "email": "admin@helpdesk.local", "password": "Password123!" }` -> copy `token`.
   - In Postman, set **Authorization -> Bearer Token** to `<token>` for all protected endpoints.
2. **Dashboard & Notifications**:
   - `GET /api/dashboard/stats`
   - `GET /api/notifications`
   - `PUT /api/notifications/read-all`
3. **Tickets**:
   - `POST /api/tickets` (JSON or `multipart/form-data` with optional `attachment` file)
   - `GET /api/tickets?search=wifi&status=Open&priority=High`
   - `GET /api/tickets/:id`
   - `PUT /api/tickets/:id`
   - `PUT /api/tickets/:id/assign` (Admin) — `{ "staffId": "<userId>" }`
   - `PUT /api/tickets/:id/status` (Admin/Staff) — `{ "status": "Resolved", "note": "Reset wireless adapter." }`
   - `DELETE /api/tickets/:id`
4. **IT Staff & Users (Admin)**:
   - `GET /api/staff`
   - `POST /api/staff` — `{ "name": "Sam Tech", "email": "sam@company.com", "password": "Password123!", "department": "Desktop Support" }`
5. **Knowledge Base & AI**:
   - `POST /api/knowledge/upload` (Admin, `form-data` with `document` file `.pdf`/`.txt` and optional `documentName`)
   - `GET /api/knowledge`
   - `DELETE /api/knowledge/:id` (Admin)
   - `GET /api/ai/status`
   - `POST /api/ai/chat` — `{ "message": "My laptop is not connecting to Wi-Fi." }`
   - `POST /api/ai/troubleshoot` — `{ "problem": "Printer is not responding." }`

---

## Automated Verification

Run the end-to-end API & RAG test script (requires MongoDB reachable on `127.0.0.1:27017` or `TEST_MONGODB_URI`):

```bash
cd backend
node scripts/verifyApi.js
```

Verify frontend production build:

```bash
cd frontend
npm run build
```

---

## Deployment Instructions

### 1. Database (MongoDB Atlas)
1. Create a free MongoDB Atlas cluster and database user.
2. Allow network access from your backend host (`0.0.0.0/0` or Render/Railway outbound IPs).
3. Copy the `mongodb+srv://...` URI for `MONGODB_URI`.

### 2. Backend (Render or Railway)
1. Push this repository to GitHub.
2. On **Render**: create a **Web Service** pointing to `backend/` (or use the included root `render.yaml` blueprint).
   - Build command: `npm install`
   - Start command: `npm start`
3. Set environment variables in Render/Railway:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your_atlas_uri>`
   - `JWT_SECRET=<strong_random_secret>`
   - `CLIENT_URL=https://your-frontend-domain.vercel.app` (supports comma-separated origins)
   - `AI_PROVIDER`, `EMBEDDING_PROVIDER`, `VECTOR_DB`, and your chosen API key(s).

### 3. Frontend (Vercel or Netlify)
1. Connect your GitHub repo on **Vercel** or **Netlify** with root directory set to `frontend/`.
   - Build command: `npm run build`
   - Output directory: `dist` (SPA rewrites are preconfigured in `frontend/vercel.json` and `frontend/netlify.toml`).
2. Set environment variable:
   - `VITE_API_URL=https://your-backend-service.onrender.com/api`
3. Update `CLIENT_URL` on the backend to match your deployed frontend URL so CORS allows requests.
=======
# IT-HELP
>>>>>>> 35bd4b74eed51630e91dd8e5aef1dc2b74405e6e
