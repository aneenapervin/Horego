# Horegallu - AI-Powered Meditation Companion

A compassionate journaling and meditation companion app powered by Gemini AI (v2). Track your emotional journey through a Zen Garden that grows with each reflection.

## Features

- 🧘 Mindful chat interface with Gemini AI (v2)
- 🌸 Zen Garden progression tracker (4 stages)
- 💾 Local storage for persistence
- 📱 Responsive, glass-morphism design
- 🔒 Privacy-first approach

## Setup Instructions

### Prerequisites
- Node.js (v14+)
- npm or yarn
- Gemini API key (enable the Responses API in Google Cloud)

### Backend Setup

1. **Install Node.js & npm** (if you haven't already)
   - Download from https://nodejs.org and follow the installer.
   - Confirm by running `node -v` and `npm -v` in a terminal.

2. **Navigate to backend directory:**
```bash
cd backend
```

3. **Install dependencies:**
```bash
npm install
```

4. **Configure environment variables:**
   - Open `backend/.env`
   - Replace `GEMINI_API_KEY=...` with your actual Gemini API key from your Google Cloud console.
   - (Optional) Set `MODEL_NAME` if you want to force a specific Gemini v2 model
     (e.g. `gemini-2.1`).  The backend now uses the **Responses API**, so you
     must choose a model from the Gemini‑2 family rather than the old v1beta
     names.

5. **Start the backend server:**
```bash
npm start
```
If you edit `server.js`, restart the process (or use `npm run dev` if you installed `nodemon`).

6. **Verify it's running**
   - Go to `http://localhost:5000` in your browser. You should see a JSON response
     rather than the default Express "Cannot GET /" message.  If you still see
     "Cannot GET /", restart the server and ensure Node is on your PATH.
   - Health check: `http://localhost:5000/api/health` (this response will show the
     currently selected model name, e.g. `gemini-2.1`).
   - The backend now communicates directly with Gemini v2 via HTTP (no SDK
     required), so you will not see v1beta model lists any more.
   - On startup the server will attempt to list models your key can access and
     log them.  It will also automatically pick the first available model and
     set `MODEL_NAME` accordingly, so you don’t need to supply one manually.
     If you prefer a specific model, still set `MODEL_NAME` in `.env`.
     If you see a warning or a 403/401, it means the key isn’t allowed to use
     the Responses API—make sure the API is enabled and the key has proper
     permissions.

This server handles chat requests by forwarding them to Gemini and returning the
response.

### Frontend Setup

1. **Serve the frontend:**
   - Option A: Use Python's built-in server (already running)
     ```bash
     python -m http.server 8000
     ```
   - Option B: Use VS Code Live Server extension
   - Option C: Use any local server (nginx, http-server, etc.)

2. **Access the app:**
   - Open browser to `http://localhost:8000`

## How It Works

### Zen Garden Stages
- **Empty Sand 🏜️**: Begin your journey (0 messages)
- **Raked Sand 〰️**: Clearing the mind (1-3 messages)
- **Balanced Stones 🪨**: Finding stability (3-7 messages)
- **Blooming Zen 🌸**: Resilience grown (7+ messages)

### API Endpoint

**POST** `/api/chat`
```json
{
  "message": "Your message here"
}
```

Response:
```json
{
  "response": "AI response from Gemini"
}
```

## Troubleshooting

### "Failed to connect to backend"
- Ensure backend is running on port 5000
- Check that `npm start` completed without errors
- Verify no firewall blocking localhost:5000

### "Failed to get response" 
- Check your Gemini API key in `.env`
- Verify API key is valid in the Google Cloud console
- Check rate limits on your Google Cloud project

### API key not working
- Generate a new API key in the Google Cloud console
- Update `backend/.env`
- Restart the backend server

## Tech Stack

- **Frontend**: React 18, Tailwind CSS, Babel
- **Backend**: Node.js, Express.js
- **AI**: Google Gemini v2 (Responses API)
- **Storage**: Browser LocalStorage

## Project Structure

```
horego/
├── index.html           # Frontend React app
├── backend/
│   ├── server.js        # Express backend
│   ├── package.json     # Dependencies
│   └── .env             # Environment variables (API key)
└── README.md            # This file
```

## Getting a Gemini API Key

1. Visit the [Google Cloud console](https://console.cloud.google.com) and enable the Generative AI "Responses" API for your project.
2. Sign up or log in
3. Create a new API key
4. Copy the key and paste it into `backend/.env`

## License

MIT
