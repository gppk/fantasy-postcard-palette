# Fantasy Postcard Palette

A tiny web app that generates an epic high‑fantasy "postcard" using OpenAI image generation, then extracts the five most distinct colours from the art and prints their HEX codes as square swatches along the side. Every browser session gets its own card; nothing is stored server‑side. Click **Generate New Card** or simply refresh to get a new one, and **Download PNG** to save the composed card.

> ⚠️ You need an OpenAI API key with access to image generation.

---

## Quickstart

```bash
# 1) Unzip, then in the project folder:
npm install

# 2) Set your OpenAI API key
cp .env.example .env
# edit .env and set OPENAI_API_KEY=...

# 3) Run
npm run dev
# Open http://localhost:3000
```

## How it works

- **Backend**: A minimal Express server exposes `GET /api/card`. It calls the OpenAI Images API (`gpt-image-1`) to generate a 1024×768 fantasy illustration and returns a Base64 image.
- **Frontend**: The page loads the image, extracts a palette with [ColorThief](https://lokeshdhakar.com/projects/color-thief/) (run in the browser), selects 5 distinct colours, and renders the postcard. A hidden `<canvas>` assembles the final export-ready PNG, including a gilded frame and the palette column.

## Customising the art

- Type a custom text in the **Custom art prompt** box before clicking **Generate New Card**.
- You can also change the default prompt inside `server.js` (`DEFAULT_PROMPT`).
- To tweak image size, pass `?size=1024x1024` on the request or change the default.

## Deployment notes

- This app holds **no state**: ideal for multiple simultaneous users; each browser session fetches its own image and builds its own card.
- If deploying behind a reverse proxy (e.g., Render/Netlify + a Node service), keep the API behind the same origin to avoid extra CORS complexity.
- For production, run `npm start` with `NODE_ENV=production`.

## Files

```
.
├── public/
│   ├── index.html       # UI
│   ├── styles.css       # styling, postcard layout
│   └── app.js           # client logic, palette extraction + export
├── server.js            # Express + OpenAI Images API
├── package.json
├── .env.example
└── README.md
```

## Troubleshooting

- **401 Unauthorized**: Check `OPENAI_API_KEY` in `.env` and restart the server.
- **CORS canvas warning**: We’re using a Base64 data URL from the server; this is same‑origin and safe for ColorThief.
- **Slow generations**: Image generation time varies per provider and quality; the UI shows a status line while waiting.

## License

MIT
