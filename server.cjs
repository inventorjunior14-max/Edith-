
require('dotenv').config();

const express = require('express');
const path = require('path');

const app = express();

app.use(express.json({ limit: '10mb' }));

const conversations = new Map();
const MAX_HISTORY = 12;

app.post('/api/chat', async (req, res) => {
  try {
    const { message, image } = req.body;

    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({
        error: 'AI key is missing.'
      });
    }

    const sessionId = req.body.sessionId || 'edith-user';

    if (!conversations.has(sessionId)) {
      conversations.set(sessionId, []);
    }

    const history = conversations.get(sessionId);

    const systemMessage = {
      role: 'system',
      content: `You are EDITH, created by Lumonko Daniel.

You are a friendly, intelligent AI assistant.
Use simple English and short answers.
Remember the conversation context.
Never invent facts.
Be helpful, respectful and safe.`
    };

    let userMessage;

    if (image) {
      if (!image.startsWith('data:image/')) {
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
            image_url: { url: image }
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

    const body = image
      ? {
          model: 'qwen/qwen3.8-27b',
          messages,
          max_completion_tokens: 2048
        }
      : {
          model: 'openai/gpt-oss-120b',
          messages,
          tools: [{ type: 'browser_search' }],
          tool_choice:
            /search|latest|recent|today|current|news|alive|dead|2026|this week|right now|up to date/i.test(message || '')
              ? 'required'
              : 'auto',
          reasoning_effort: 'low',
          max_completion_tokens: 2048
        };

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify(body)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error(data);

      return res.status(502).json({
        error: 'AI request failed. Check Groq limits or model settings.'
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error('Empty AI response');
    }

    history.push(
      {
        role: 'user',
        content: message || 'User sent an image.'
      },
      {
        role: 'assistant',
        content: reply
      }
    );

    while (history.length > MAX_HISTORY * 2) {
      history.shift();
    }

    res.json({ reply });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: 'Server error.'
    });
  }
});

app.post('/api/reset', (req, res) => {
  const sessionId = req.body.sessionId || 'edith-user';

  conversations.delete(sessionId);

  res.json({
    reply: 'EDITH memory cleared.'
  });
});

// Serve the built website
const distPath = path.join(__dirname, 'dist');

app.use(express.static(distPath));

app.use((req, res, next) => {
  if (req.method !== 'GET') return next();

  res.sendFile(path.join(distPath, 'index.html'), error => {
    if (error) next(error);
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`EDITH is running on port ${PORT}`);
});

