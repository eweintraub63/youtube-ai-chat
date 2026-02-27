require('dotenv').config();
const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const OpenAI = require('openai');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const URI = process.env.REACT_APP_MONGODB_URI || process.env.MONGODB_URI || process.env.REACT_APP_MONGO_URI;
const DB = 'chatapp';

let db;

async function connect() {
  const client = await MongoClient.connect(URI);
  db = client.db(DB);
  console.log('MongoDB connected');
}

app.get('/', (req, res) => {
  res.send(`
    <html>
      <body style="font-family:sans-serif;padding:2rem;background:#c41e3a;color:white;min-height:100vh;display:flex;align-items:center;justify-content:center;margin:0">
        <div style="text-align:center">
          <h1>YouTube AI Chat API Server</h1>
          <p>Backend is running. Use the React app at <a href="http://localhost:3000" style="color:#ffd700">localhost:3000</a></p>
          <p><a href="/api/status" style="color:#ffd700">Check DB status</a></p>
        </div>
      </body>
    </html>
  `);
});

app.get('/api/status', async (req, res) => {
  try {
    const usersCount = await db.collection('users').countDocuments();
    const sessionsCount = await db.collection('sessions').countDocuments();
    res.json({ usersCount, sessionsCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Users ────────────────────────────────────────────────────────────────────

app.post('/api/users', async (req, res) => {
  try {
    const { username, password, email, firstName, lastName } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });
    if (!firstName || !lastName)
      return res.status(400).json({ error: 'First name and last name required' });
    const name = String(username).trim().toLowerCase();
    const existing = await db.collection('users').findOne({ username: name });
    if (existing) return res.status(400).json({ error: 'Username already exists' });
    const hashed = await bcrypt.hash(password, 10);
    await db.collection('users').insertOne({
      username: name,
      password: hashed,
      email: email ? String(email).trim().toLowerCase() : null,
      firstName: String(firstName).trim(),
      lastName: String(lastName).trim(),
      createdAt: new Date().toISOString(),
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/users/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });
    const name = username.trim().toLowerCase();
    const user = await db.collection('users').findOne({ username: name });
    if (!user) return res.status(401).json({ error: 'User not found' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Invalid password' });
    res.json({ 
      ok: true, 
      username: name,
      firstName: user.firstName || '',
      lastName: user.lastName || ''
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Sessions ─────────────────────────────────────────────────────────────────

app.get('/api/sessions', async (req, res) => {
  try {
    const { username } = req.query;
    if (!username) return res.status(400).json({ error: 'username required' });
    const sessions = await db
      .collection('sessions')
      .find({ username })
      .sort({ createdAt: -1 })
      .toArray();
    res.json(
      sessions.map((s) => ({
        id: s._id.toString(),
        agent: s.agent || null,
        title: s.title || null,
        createdAt: s.createdAt,
        messageCount: (s.messages || []).length,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sessions', async (req, res) => {
  try {
    const { username, agent } = req.body;
    if (!username) return res.status(400).json({ error: 'username required' });
    const { title } = req.body;
    const result = await db.collection('sessions').insertOne({
      username,
      agent: agent || null,
      title: title || null,
      createdAt: new Date().toISOString(),
      messages: [],
    });
    res.json({ id: result.insertedId.toString() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/sessions/:id', async (req, res) => {
  try {
    await db.collection('sessions').deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/sessions/:id/title', async (req, res) => {
  try {
    const { title } = req.body;
    await db.collection('sessions').updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: { title } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Messages ─────────────────────────────────────────────────────────────────

app.post('/api/messages', async (req, res) => {
  try {
    const { session_id, role, content, imageData, charts, toolCalls } = req.body;
    if (!session_id || !role || content === undefined)
      return res.status(400).json({ error: 'session_id, role, content required' });
    const msg = {
      role,
      content,
      timestamp: new Date().toISOString(),
      ...(imageData && {
        imageData: Array.isArray(imageData) ? imageData : [imageData],
      }),
      ...(charts?.length && { charts }),
      ...(toolCalls?.length && { toolCalls }),
    };
    await db.collection('sessions').updateOne(
      { _id: new ObjectId(session_id) },
      { $push: { messages: msg } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/messages', async (req, res) => {
  try {
    const { session_id } = req.query;
    if (!session_id) return res.status(400).json({ error: 'session_id required' });
    const doc = await db
      .collection('sessions')
      .findOne({ _id: new ObjectId(session_id) });
    const raw = doc?.messages || [];
    const msgs = raw.map((m, i) => {
      const arr = m.imageData
        ? Array.isArray(m.imageData)
          ? m.imageData
          : [m.imageData]
        : [];
      return {
        id: `${doc._id}-${i}`,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        images: arr.length
          ? arr.map((img) => ({ data: img.data, mimeType: img.mimeType }))
          : undefined,
        charts: m.charts?.length ? m.charts : undefined,
        toolCalls: m.toolCalls?.length ? m.toolCalls : undefined,
      };
    });
    res.json(msgs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── YouTube Channel Download ─────────────────────────────────────────────────

app.post('/api/youtube/channel', async (req, res) => {
  try {
    const { channelUrl, maxVideos = 10 } = req.body;
    if (!channelUrl) {
      return res.status(400).json({ error: 'Channel URL required' });
    }

    const limit = Math.min(Math.max(1, parseInt(maxVideos) || 10), 100);
    
    // Dynamic import for ES module
    const { Innertube } = await import('youtubei.js');
    const youtube = await Innertube.create();

    // Extract channel handle or ID from URL
    let channelIdentifier = channelUrl;
    const handleMatch = channelUrl.match(/@[\w.-]+/);
    const channelIdMatch = channelUrl.match(/channel\/(UC[\w-]+)/);
    
    if (handleMatch) {
      channelIdentifier = handleMatch[0];
    } else if (channelIdMatch) {
      channelIdentifier = channelIdMatch[1];
    }

    console.log(`[YouTube] Fetching channel: ${channelIdentifier}, max videos: ${limit}`);

    // Get channel info
    const channel = await youtube.getChannel(channelIdentifier);
    const channelName = channel.metadata?.title || channelIdentifier;
    
    // Get videos tab
    let videosTab = await channel.getVideos();
    
    const videos = [];
    let processed = 0;

    // Collect videos
    while (videos.length < limit) {
      const items = videosTab.videos || [];
      
      for (const video of items) {
        if (videos.length >= limit) break;
        
        try {
          const videoId = video.id;
          if (!videoId) continue;

          // Get detailed video info
          const info = await youtube.getInfo(videoId);
          const details = info.basic_info;
          
          // Try to get transcript
          let transcript = null;
          try {
            const transcriptInfo = await info.getTranscript();
            if (transcriptInfo?.transcript?.content?.body?.initial_segments) {
              transcript = transcriptInfo.transcript.content.body.initial_segments
                .map(seg => seg.snippet?.text || '')
                .filter(t => t)
                .join(' ');
            }
          } catch (e) {
            // Transcript not available
          }

          const videoData = {
            video_id: videoId,
            title: details.title || video.title?.text || '',
            description: details.short_description || '',
            transcript: transcript,
            duration_seconds: details.duration || 0,
            release_date: video.published?.text || details.upload_date || null,
            view_count: details.view_count || 0,
            like_count: info.basic_info?.like_count || 0,
            comment_count: info.basic_info?.comment_count || 0,
            video_url: `https://www.youtube.com/watch?v=${videoId}`,
            thumbnail_url: details.thumbnail?.[0]?.url || 
                          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            channel_name: channelName,
          };

          videos.push(videoData);
          processed++;
          console.log(`[YouTube] Processed ${processed}/${limit}: ${videoData.title.slice(0, 50)}...`);
          
        } catch (videoErr) {
          console.error(`[YouTube] Error processing video:`, videoErr.message);
        }
      }

      // Try to get more videos if needed
      if (videos.length < limit && videosTab.has_continuation) {
        try {
          videosTab = await videosTab.getContinuation();
        } catch (e) {
          break;
        }
      } else {
        break;
      }
    }

    const result = {
      channel_name: channelName,
      channel_url: channelUrl,
      download_date: new Date().toISOString(),
      video_count: videos.length,
      videos: videos
    };

    console.log(`[YouTube] Complete: ${videos.length} videos downloaded`);
    res.json(result);

  } catch (err) {
    console.error('[YouTube] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Image Generation ─────────────────────────────────────────────────────────

app.post('/api/generate-image', async (req, res) => {
  try {
    const { prompt, anchorImage } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt required' });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'OpenAI API key not configured' });
    }

    const openai = new OpenAI({ apiKey });

    console.log(`[Image Gen] Generating image for prompt: ${prompt.slice(0, 100)}...`);

    // If anchor image provided, use image edit/variation (requires different approach)
    // For now, use standard generation with prompt enhancement
    let enhancedPrompt = prompt;
    if (anchorImage) {
      enhancedPrompt = `Based on this visual concept, create: ${prompt}. Make it visually cohesive and professional.`;
    }

    const response = await openai.images.generate({
      model: 'dall-e-3',
      prompt: enhancedPrompt,
      n: 1,
      size: '1024x1024',
      response_format: 'b64_json',
    });

    const imageData = response.data[0].b64_json;
    const revisedPrompt = response.data[0].revised_prompt;

    console.log(`[Image Gen] Success. Revised prompt: ${revisedPrompt?.slice(0, 100)}...`);

    res.json({
      success: true,
      image: imageData,
      mimeType: 'image/png',
      revisedPrompt: revisedPrompt,
    });

  } catch (err) {
    console.error('[Image Gen] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3001;

connect()
  .then(() => {
    app.listen(PORT, () => console.log(`Server on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
