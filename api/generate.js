module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Use POST' });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    const relatedKeys = Object.keys(process.env).filter(k => k.toUpperCase().includes('ANTHROPIC'));
    res.status(500).json({
      error: 'ANTHROPIC_API_KEY is not set in this project\'s environment variables.',
      debug_related_env_keys_found: relatedKeys
    });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  const topic = (body && body.topic) ? String(body.topic).slice(0, 300) : '';
  if (!topic) {
    res.status(400).json({ error: 'Missing "topic" in request body.' });
    return;
  }

  const prompt =
    'Generate a list for this request: "' + topic + '"\n\n' +
    'Respond with ONLY a raw JSON array, no markdown fences, no commentary. ' +
    'Each item must be an object with exactly two keys: "title" (short) and ' +
    '"description" (one or two plain sentences). ' +
    'Cover the full range implied by the request. Cap the list at 120 items.';

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 4000,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      res.status(502).json({ error: 'Anthropic API error: ' + errText });
      return;
    }

    const data = await response.json();
    const text = (data.content || [])
      .filter(block => block.type === 'text')
      .map(block => block.text)
      .join('');

    const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
    let items;
    try {
      items = JSON.parse(cleaned);
    } catch (e) {
      res.status(502).json({ error: 'Could not parse model output as JSON.' });
      return;
    }

    if (!Array.isArray(items)) {
      res.status(502).json({ error: 'Model did not return a JSON array.' });
      return;
    }

    res.status(200).json({ items });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
