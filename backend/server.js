// backend/server.js
const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// API key and model configuration
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('❌ GEMINI_API_KEY not found in .env file');
  process.exit(1);
}

// Gemini v2 model name (responses API). Can be overridden via $MODEL_NAME in .env.
let MODEL_NAME = process.env.MODEL_NAME || '';

// Validate API key and list available models at startup for debugging.
async function validateKey() {
  try {
    // use key as query parameter; this works with plain API keys
    const listResp = await axios.get(
      `https://generativelanguage.googleapis.com/v1/models?key=${apiKey}`
    );
    const names = listResp.data?.models?.map(m => m.name) || [];
    console.log('Key has access to models:', names);
    if (!MODEL_NAME && names.length > 0) {
      // choose first model returned (order is not guaranteed but usually
      // newest/strongest appear early).  Strip any "models/" prefix that the
      // service might include in the returned names.
      MODEL_NAME = names[0].replace(/^models\//, '');
      console.log(`Auto-selected model: ${MODEL_NAME}`);
    }
    if (names.length === 0) {
      console.warn('Warning: key has access to no models. Chat requests will fail.');
    }
  } catch (e) {
    console.warn('Failed to list models during startup:', e.response?.status, e.response?.data || e.message);
    console.warn('Make sure your API key is valid and the Responses API is enabled in the Google Cloud console.');
    // fallback to a hardcoded model if listing fails
    if (!MODEL_NAME) MODEL_NAME = 'gemini-2.0-flash';
  }
}



// In-memory session storage (for conversation history)
// Note: This resets when server restarts. For production, use a database.
const sessions = new Map();

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'Server is running', 
    provider: 'Gemini v2 (Responses API)',
    model: MODEL_NAME,
    timestamp: new Date().toISOString()
  });
});

// Root route provides a simple JSON page. If you open http://localhost:5000
// in a browser and see "Cannot GET /", it means the server process you're
// visiting isn't the Express instance (either it's not running or you haven't
// restarted it after editing).  Start the backend with Node and make sure
// your PATH includes node/npm (see README).  The handler below is what returns
// the JSON shown when the correct server is up.
app.get('/', (req, res) => {
  res.json({ 
    message: '🌸 Welcome to Horegallu API',
    endpoints: {
      health: 'GET /api/health',
      chat: 'POST /api/chat'
    }
  });
});

// Chat endpoint with automatic fallback to legacy v1beta if necessary
let useLegacy = false;
app.post('/api/chat', async (req, res) => {
  const sessionId = req.headers['x-session-id'] || 'default';

  try {
    const { message } = req.body;

    if (!message || message.trim() === '') {
      return res.status(400).json({ error: 'Message is required' });
    }

    // history tracking
    let chatHistory = sessions.get(sessionId) || [];
    chatHistory.push(message);

    const saveHistory = () => {
      if (chatHistory.length > 20) chatHistory = chatHistory.slice(-20);
      sessions.set(sessionId, chatHistory);
    };

    // v2 call helper - use correct /v1beta/models/{model}:generateContent endpoint
    const callV2 = async () => {
      const payload = {
        contents: [
          { role: 'user', parts: [{ text: message }] }
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2000
        }
      };
      const resp = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${apiKey}`,
        payload,
        { headers: { 'Content-Type': 'application/json' } }
      );
      // Extract text from candidates
      let text = '';
      if (resp.data.candidates && resp.data.candidates[0]) {
        const content = resp.data.candidates[0].content;
        if (content && content.parts) {
          for (const part of content.parts) {
            if (part.text) text += part.text;
          }
        }
      }
      return text;
    };

    // legacy v1beta call helper - use chat-bison-001:generateContent
    const callLegacy = async () => {
      const payload = {
        contents: [
          { role: 'user', parts: [{ text: message }] }
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2000
        }
      };
      const legacyResp = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/chat-bison-001:generateContent?key=${apiKey}`,
        payload,
        { headers: { 'Content-Type': 'application/json' } }
      );
      let text = '';
      if (legacyResp.data.candidates && legacyResp.data.candidates[0]) {
        const content = legacyResp.data.candidates[0].content;
        if (content && content.parts) {
          for (const part of content.parts) {
            if (part.text) text += part.text;
          }
        }
      }
      return text;
    };

    let botResponse = '';

    if (!useLegacy) {
      try {
        botResponse = await callV2();
      } catch (e) {
        const status = e.response?.status;
        if (status === 401 || status === 403 || status === 404) {
          console.warn(`Switching to legacy model due to v2 error (${status})`);
          useLegacy = true;
          botResponse = await callLegacy();
        } else {
          throw e;
        }
      }
    } else {
      botResponse = await callLegacy();
    }

    chatHistory.push(botResponse);
    saveHistory();

    return res.json({ response: botResponse, sessionId, messageCount: chatHistory.length });

  } catch (error) {
    console.error('❌ Gemini API Error:', error.message);
    if (error.response?.status === 403) {
      return res.status(403).json({
        error: 'API key does not have permission to use the Responses API. ' +
               'Enable the Generative AI Responses API in Google Cloud and/or ' +
               'use a key with proper access.',
        details: error.response.data
      });
    }
    if (error.response?.status === 404) {
      return res.status(404).json({
        error: 'Model not found or you lack access to it. ' +
               'Check MODEL_NAME or try a different Gemini v2 model.',
        details: error.response.data
      });
    }
    if (error.status === 429) {
      return res.status(429).json({
        error: 'Rate limit exceeded. Please wait a moment before trying again.'
      });
    }
    if (error.message.includes('API key')) {
      return res.status(401).json({
        error: 'Invalid API key. Please check your .env file.'
      });
    }
    res.status(500).json({
      error: 'Failed to get response',
      details: error.message
    });
  }
});

// start server after validating key
(async () => {
  await validateKey();
  app.listen(PORT, () => {
    console.log(`\n🌸 Horegallu server running on http://localhost:${PORT}`);
    console.log(`🤖 AI Provider: Gemini (${MODEL_NAME})`);
    console.log(`📡 Endpoints:`);
    console.log(`   GET  /api/health`);
    console.log(`   POST /api/chat\n`);
  });
})();