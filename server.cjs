
require('dotenv').config();

const express = require('express');
const path = require('path');
const crypto = require('crypto');

const app = express();

app.use(express.json({ limit: '10mb' }));

const PORT = process.env.PORT || 3000;
const MAX_HISTORY = 12;

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

const conversations = new Map();

// ------------------------------
// SUPABASE CONNECTION
// ------------------------------

async function supabaseRequest(url, options = {}) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('Supabase configuration is missing.');
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  const result = await response.text();

  if (!response.ok) {
    throw new Error(`Supabase error ${response.status}: ${result}`);
  }

  return result ? JSON.parse(result) : [];
}

// ------------------------------
// VERIFY SUPABASE USER
// ------------------------------

async function verifyUser(req, res, next) {
  try {
    const authorization = req.headers.authorization || '';

    if (!authorization.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Please sign in to EDITH.'
      });
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        error: 'Missing access token.'
      });
    }

    const response = await fetch(
      `${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`,
      {
        method: 'GET',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${token}`
        }
      }
    );

    if (!response.ok) {
      return res.status(401).json({
        error: 'Your login has expired. Please sign in again.'
      });
    }

    const user = await response.json();

    if (!user || !user.id) {
      return res.status(401).json({
        error: 'Could not verify your account.'
      });
    }

    // Use the verified Supabase ID only.
    req.userId = user.id;
    req.userEmail = user.email;

    next();

  } catch (error) {
    console.error('Authentication error:', error.message);

    res.status(401).json({
      error: 'Authentication failed.'
    });
  }
}

// ------------------------------
// MEMORY URL
// ------------------------------

function memoryURL(params) {
  const url = new URL(
    `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/edith_memory`
  );

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  return url.toString();
}

// ------------------------------
// LOAD PERMANENT FACTS
// ------------------------------

async function loadMemories(userId) {
  const url = memoryURL({
    select: 'memory_key,memory_value',
    user_id: `eq.${userId}`,
    memory_key: 'not.like.chat_*',
    order: 'created_at.asc',
    limit: '100'
  });

  return supabaseRequest(url);
}

// ------------------------------
// LOAD CHAT HISTORY
// ------------------------------

async function loadHistory(userId) {
  const url = memoryURL({
    select: 'memory_key,memory_value,created_at',
    user_id: `eq.${userId}`,
    memory_key: 'like.chat_*',
    order: 'created_at.desc',
    limit: String(MAX_HISTORY)
  });

  const rows = await supabaseRequest(url);
  const history = [];

  for (const row of rows.reverse()) {
    try {
      const saved = JSON.parse(row.memory_value);

      if (saved.user && saved.assistant) {
        history.push(
          {
            role: 'user',
            content: saved.user
          },
          {
            role: 'assistant',
            content: saved.assistant
          }
        );
      }
    } catch {
      console.error('Could not read saved conversation.');
    }
  }

  return history.slice(-MAX_HISTORY * 2);
}

// ------------------------------
// SAVE CONVERSATION
// ------------------------------

async function saveConversation(userId, userText, reply) {
  const record = {
    user_id: userId,
    memory_key: `chat_${Date.now()}_${crypto.randomUUID()}`,
    memory_value: JSON.stringify({
      user: userText,
      assistant: reply
    }),
    created_at: new Date().toISOString()
  };

  const url = memoryURL({
    on_conflict: 'user_id,memory_key'
  });

  await supabaseRequest(url, {
    method: 'POST',
    headers: {
      Prefer: 'resolution=merge-duplicates,return=minimal'
    },
    body: JSON.stringify([record])
  });
}

// ------------------------------
// EDITH CHAT API
// ------------------------------

app.post('/api/chat', verifyUser, async (req, res) => {
  try {
    const { message, image } = req.body;

    if (!GROQ_API_KEY) {
      return res.status(500).json({
        error: 'AI key is missing.'
      });
    }

    if (!message && !image) {
      return res.status(400).json({
        error: 'Please send a message or image.'
      });
    }

    // Identity comes from verified Supabase login.
    // Never trust a browser-supplied sessionId.
    const userId = req.userId;

    let history = [];
    let facts = [];
    let memoryAvailable = false;

    try {
      [history, facts] = await Promise.all([
        loadHistory(userId),
        loadMemories(userId)
      ]);

      memoryAvailable = true;

    } catch (error) {
      console.error('Memory loading failed:', error.message);

      history = conversations.get(userId) || [];
    }

    const savedFacts = facts.map(fact =>
      `${fact.memory_key}: ${fact.memory_value}`
    ).join('\n');

    const systemMessage = {
      role: 'system',
      content: `You are EDITH, a personal AI assistant created by Lumonko Daniel.

IDENTITY:
Your name is EDITH.
Your creator is Lumonko Daniel.
The verified account owner is ${req.userEmail || 'the signed-in user'}.
Address your creator as Creator when appropriate.
Do not claim that every account user is your creator.

PERSONALITY:
Be friendly, intelligent and respectful.
Use simple English and short answers.
Remember previous conversations using the supplied history.
Use saved memories when relevant.
Never invent facts.
Never pretend to remember something that is not provided.

CAPABILITIES:
Understand uploaded images.
Help with technology, science and engineering.
Use browser search for recent news and changing facts when available.
Include sources when searching.

SAVED PERSONAL MEMORIES:
${savedFacts || 'No additional saved facts have been saved yet.'}

Always be helpful, honest and safe.`
    };

    let userMessage;

    if (image) {
      if (
        typeof image !== 'string' ||
        !image.startsWith('data:image/')
      ) {
        return res.status(400).json({
          error: 'Invalid image.'
        });
      }

      userMessage = {
        role: 'user',
        content: [
          {
            type: 'text',
            text: message || 'Describe this picture.'
          },
          {
            type: 'image_url',
            image_url: {
              url: image
            }
          }
        ]
      };

    } else {
      userMessage = {
        role: 'user',
        content: message
      };
    }

    const messages = [
      systemMessage,
      ...history,
      userMessage
    ];

    const searchNeeded =
      /search|latest|recent|today|current|news|alive|dead|2026|this week|right now|up to date/i
        .test(message || '');

    const body = image
      ? {
          model: 'qwen/qwen3.8-27b',
          messages,
          max_completion_tokens: 2048
        }
      : {
          model: 'openai/gpt-oss-120b',
          messages,
          tools: [
            {
              type: 'browser_search'
            }
          ],
          tool_choice: searchNeeded ? 'required' : 'auto',
          reasoning_effort: 'low',
          max_completion_tokens: 2048
        };

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${GROQ_API_KEY}`
        },
        body: JSON.stringify(body)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error('Groq error:', data);

      return res.status(502).json({
        error: 'AI request failed. Check Groq limits or model settings.'
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error('Empty AI response.');
    }

    const userText = message || 'User sent an image.';

    history.push(
      {
        role: 'user',
        content: userText
      },
      {
        role: 'assistant',
        content: reply
      }
    );

    history = history.slice(-MAX_HISTORY * 2);

    conversations.set(userId, history);

    let memorySaved = false;

    try {
      await saveConversation(userId, userText, reply);
      memorySaved = true;

    } catch (error) {
      console.error('Memory saving failed:', error.message);
    }

    res.json({
      reply,
      memorySaved,
      memoryAvailable
    });

  } catch (error) {
    console.error('EDITH error:', error);

    res.status(500).json({
      error: 'EDITH encountered a server error.'
    });
  }
});

// ------------------------------
// RESET CHAT HISTORY
// ------------------------------

app.post('/api/reset', verifyUser, async (req, res) => {
  const userId = req.userId;

  conversations.delete(userId);

  try {
    const url = memoryURL({
      user_id: `eq.${userId}`,
      memory_key: 'like.chat_*'
    });

    await supabaseRequest(url, {
      method: 'DELETE'
    });

    res.json({
      reply: 'Recent conversation history cleared.'
    });

  } catch (error) {
    console.error('Reset error:', error.message);

    res.status(500).json({
      error: 'Could not clear saved conversation history.'
    });
  }
});

// ------------------------------
// WEBSITE
// ------------------------------

const distPath = path.join(__dirname, 'dist');

app.use(express.static(distPath));

app.use((req, res, next) => {
  if (req.method !== 'GET') {
    return next();
  }

  res.sendFile(
    path.join(distPath, 'index.html'),
    error => {
      if (error) next(error);
    }
  );
});

// ------------------------------
// START EDITH
// ------------------------------

app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `EDITH AI with verified login and permanent memory running on port ${PORT}`
  );
});
  
