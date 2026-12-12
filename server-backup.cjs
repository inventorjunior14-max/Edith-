const express = require('express');
const app = express();

app.use(express.json({ limit: '10mb' }));

app.post('/api/chat', async (req, res) => {
  try {
    const { message, image } = req.body;

    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({
        error: 'AI key is missing.'
      });
    }

    const systemMessage = {
      role: 'system',
      content: `You are EDITH, created by Lumonko Daniel.

Be friendly, intelligent, and use simple English.

For questions about recent events, news, people, facts
you are unsure about, or information that may have changed,
use browser search to find reliable information.

Never invent facts. If you cannot verify something,
say so honestly.

When you search, include the sources in your answer.
Keep answers short unless the user requests details.`
    };

    let body;

    if (image) {
      if (!image.startsWith('data:image/')) {
        return res.status(400).json({
          error: 'Invalid image.'
        });
      }

      body = {
        model: 'qwen/qwen3.8-27b',
        messages: [
          systemMessage,
          {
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
          }
        ]
      };
    } else {
      body = {
        model: 'openai/gpt-oss-120b',
        messages: [
          systemMessage,
          {
            role: 'user',
            content: message
          }
        ],
        tools: [
          {
            type: 'browser_search'
          }
        ],
        tool_choice: /search|latest|recent|today|current|news|alive|dead|2026|this week|right now|up to date/i.test(message || '') ? 'required' : 'auto',
        reasoning_effort: 'low',
        max_completion_tokens: 2048
      };
    }

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization':
            `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify(body)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error(data);
      return res.status(502).json({
        error: 'AI request failed. Check Groq limits.'
      });
    }

    res.json({
      reply: data.choices[0].message.content
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Server error.'
    });
  }
});

app.listen(3000, '127.0.0.1', () => {
  console.log('EDITH AI server running on port 3000');
});
