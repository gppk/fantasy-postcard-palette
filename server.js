import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static('public'));

// --- OpenAI Client ---
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Utility: pick sensible defaults for the art prompt
// const DEFAULT_PROMPT = `High‑fantasy epic illustration, cinematic composition, sweeping landscape,
// one figure in the mid‑ground who could be a D&D hero, painterly brushwork, dramatic rim lighting,
// fog, sparks, swirling dust, intricate armor and fabrics, ultra‑detailed,
// sharp focus, trending artstation, 4k`;
// --- Prompt + Themes ---
const BASE_PROMPT = `High‑fantasy illustration, cinematic composition, sweeping landscape,
detailed characters, painterly brushwork, ultra‑detailed, sharp focus, artstation quality`;

const COLOR_THEMES = [
  "dominated by fiery reds and oranges, volcanic glow, ember sparks",
  "icy blues and silvers, frozen tundra, crystalline light",
  "lush emerald greens and warm golden sunlight in an ancient forest",
  "ethereal violets and magentas, arcane mist, bioluminescent accents",
  "stormy deep blues with teal lightning and swirling clouds",
  "desert ambers and turquoise skies, sun‑bleached stone",
  "nocturnal palette with moonlit cool greys and sapphire highlights",
  "pastel aurora gradients—mint, lavender, peach—celestial ambience"
];

// GET /api/card?prompt=<custom>&seed=<num>&size=1024x768
// GET /api/card?prompt=<custom>&size=1024x1024|1024x1536|1536x1024|auto
app.get('/api/card', async (req, res) => {
  try {
    // Choose a theme: ?theme=... or random if none provided
    let theme = (req.query.theme && String(req.query.theme).trim()) || null;
    if (!theme || theme === 'random') {
      theme = COLOR_THEMES[Math.floor(Math.random() * COLOR_THEMES.length)];
    }

    const prompt = `${BASE_PROMPT}, ${theme}, color‑rich, high contrast, varied lighting`;
    // const prompt = (req.query.prompt && String(req.query.prompt).trim()) || DEFAULT_PROMPT;

    const allowed = new Set(['1024x1024','1024x1536','1536x1024','auto']);
    const requested = String(req.query.size || '1024x1024');
    const size = allowed.has(requested) ? requested : '1024x1024';

    const img = await openai.images.generate({
      model: 'gpt-image-1',
      prompt,
      size,
      n: 1
    });

    const b64 = img.data[0].b64_json;
    res.json({ image_b64: b64, used_prompt: prompt, size });
  } catch (err) {
    console.error(err);
    res.status(err.status || 500).json({ error: true, message: err.message || 'Image generation failed' });
  }
});


app.listen(port, () => {
  console.log(`Fantasy Postcard Palette listening on http://localhost:${port}`);
});
