const { Redis } = require('@upstash/redis');

let redis = null;
function getRedis(){
  if(!redis){
    redis = Redis.fromEnv({ automaticDeserialization: false });
  }
  return redis;
}

module.exports = async function handler(req, res) {
  let client;
  try{
    client = getRedis();
  }catch(e){
    res.status(500).json({ error: 'Redis is not configured. Set up the Upstash Redis integration in your Vercel project (see README).' });
    return;
  }

  if(req.method === 'GET'){
    const key = req.query.key;
    if(!key){ res.status(400).json({ error: 'Missing key' }); return; }
    try{
      const value = await client.get(key);
      res.status(200).json({ value: value === undefined ? null : value });
    }catch(e){
      res.status(500).json({ error: e.message });
    }
    return;
  }

  if(req.method === 'POST'){
    let body = req.body;
    if(typeof body === 'string'){
      try{ body = JSON.parse(body); }catch(e){ body = {}; }
    }
    const { key, value } = body || {};
    if(!key){ res.status(400).json({ error: 'Missing key' }); return; }
    try{
      await client.set(key, value);
      res.status(200).json({ ok: true });
    }catch(e){
      res.status(500).json({ error: e.message });
    }
    return;
  }

  res.status(405).json({ error: 'Use GET or POST' });
};
