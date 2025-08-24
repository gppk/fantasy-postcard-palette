// server.js
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.static('public'));

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// ------------------ Prompts ------------------
const BASE_PROMPT = `High-fantasy character illustration, designed as if for a collectible miniature figure.
Full-body view, entire character visible head-to-toe, standing on a small scenic base,
dynamic heroic pose, clear silhouette, strong directional lighting, highly detailed armor,
weapons, and clothing. Intricate textures for painting: metal, fabric, leather, bone, wood.
Centered single character, not cropped, sharp focus, painterly brushwork, artstation quality.`;

// palette themes to diversify colours
const COLOR_THEMES = [
  "dominated by fiery reds and oranges, volcanic glow, ember sparks",
  "icy blues and silvers, frozen tundra, crystalline light",
  "lush emerald greens and warm golden sunlight in an ancient forest",
  "ethereal violets and magentas, arcane mist, bioluminescent accents",
  "stormy deep blues with teal lightning and swirling clouds",
  "desert ambers and turquoise skies, sun-bleached stone",
  "nocturnal palette with moonlit cool greys and sapphire highlights",
  "pastel aurora gradients—mint, lavender, peach—celestial ambience"
];

// archetypes to keep results miniature‑useful but varied
const ARCHETYPES = [
  "armored knight with sword and shield",
  "arcane wizard casting a spell",
  "stealthy rogue with twin daggers",
  "dwarven warrior with axe and hammer",
  "elven ranger with bow and quiver",
  "orc berserker with massive axe",
  "paladin in radiant plate armor",
  "necromancer surrounded by dark energy",
  "battle cleric with mace and holy sigil",
  "dragonborn gladiator with spear"
];

// ------------------ Route ------------------
// GET /api/card?prompt=<custom>&theme=<string|random>&archetype=<string|random>&size=1024x1024|1024x1536|1536x1024|auto
app.get('/api/card', async (req, res) => {
  try {
    // ----- size handling (req must be inside the handler) -----
    const allowed = new Set(['1024x1024', '1024x1536', '1536x1024', 'auto']);
    const requested = String(req.query.size || '1536x1024'); // landscape default
    const size = allowed.has(requested) ? requested : '1536x1024';

    // ----- theme selection -----
    let theme = (req.query.theme && String(req.query.theme).trim()) || '';
    if (!theme || theme.toLowerCase() === 'random') {
      theme = COLOR_THEMES[Math.floor(Math.random() * COLOR_THEMES.length)];
    }

    // ----- archetype selection -----
    let archetype = (req.query.archetype && String(req.query.archetype).trim()) || '';
    if (!archetype || archetype.toLowerCase() === 'random') {
      archetype = ARCHETYPES[Math.floor(Math.random() * ARCHETYPES.length)];
    }

    // ----- user prompt override (optional) -----
    const userPrompt = (req.query.prompt && String(req.query.prompt).trim()) || '';
    const core = userPrompt || BASE_PROMPT;

    const prompt = `${core}, ${archetype}, ${theme}, color-rich, high contrast, varied lighting`;

    // ----- image generation -----
    const img = await openai.images.generate({
      model: 'gpt-image-1',
      prompt,
      size,
      n: 1
    });

    const b64 = img.data[0].b64_json;
    res.json({ image_b64: b64, used_prompt: prompt, size, theme, archetype });
  } catch (err) {
    console.error(err);
    res.status(err.status || 500).json({ error: true, message: err.message || 'Image generation failed' });
  }
});

app.listen(port, () => {
  console.log(`Fantasy Postcard Palette listening on http://localhost:${port}`);
});
