/* global ColorThief */
const artEl = document.getElementById('art');
const paletteEl = document.getElementById('palette');
const statusEl = document.getElementById('status');
const promptInput = null;
const generateBtn = document.getElementById('generateBtn');
const downloadBtn = document.getElementById('downloadBtn');
const exportCanvas = document.getElementById('exportCanvas');

async function generateCard() {
  try {
    setStatus('Generating art with OpenAI…');
    downloadBtn.disabled = true;
    paletteEl.innerHTML = '';

    const qs = ''; // no custom prompt;
    const res = await fetch(`/api/card${qs}`);
    if (!res.ok) {
      throw new Error(`Server error ${res.status}`);
    }
    const data = await res.json();

    const src = `data:image/png;base64,${data.image_b64}`;

    // Wait for image load then extract colors
    await new Promise((resolve, reject) => {
      artEl.onload = () => resolve();
      artEl.onerror = (e) => reject(e);
      artEl.src = src;
      // We need this hint for ColorThief using canvas
      artEl.crossOrigin = 'anonymous';
    });

    setStatus('Extracting color palette…');
    const thief = new ColorThief();
    // getPalette(image, colorCount, quality)
    const palette = thief.getPalette(artEl, 8, 10) // ask for 8, we'll pick 5 distinct
      .map(rgb => ({ rgb, hex: rgbToHex(rgb) }));

    // De-duplicate similar colors and take 5 with max hue/sat spread
    const top5 = pickDistinct(palette, 5);

    renderPalette(top5);

    // Enable download
    await composeExport(top5);
    downloadBtn.disabled = false;
    setStatus('Done.');
  } catch (err) {
    console.error(err);
    setStatus('Failed: ' + err.message);
  }
}

function setStatus(s) { statusEl.textContent = s; }

function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// simple perceptual luma: choose black/white text
function getTextColor([r, g, b]) {
  const luma = 0.2126*r + 0.7152*g + 0.0722*b;
  return luma > 180 ? '#111' : '#fff';
}

function renderPalette(colors) {
  paletteEl.innerHTML = '';
  colors.forEach(c => {
    const div = document.createElement('div');
    div.className = 'swatch';
    div.style.background = c.hex;
    div.style.color = getTextColor(c.rgb);
    div.textContent = c.hex;
    paletteEl.appendChild(div);
  });
}

// heuristic: greedily pick farthest colors in LAB space
function pickDistinct(palette, count) {
  if (palette.length <= count) return palette;
  const lab = (rgb) => rgbToLab(rgb);
  const dist = (a, b) => {
    const A = lab(a), B = lab(b);
    return Math.sqrt((A[0]-B[0])**2 + (A[1]-B[1])**2 + (A[2]-B[2])**2);
  };

  // start with most saturated-ish color
  const sat = ([r,g,b]) => {
    const mx = Math.max(r,g,b), mn = Math.min(r,g,b);
    return (mx - mn) / (mx || 1);
  };
  const sorted = [...palette].sort((a,b) => sat(b.rgb) - sat(a.rgb));
  const chosen = [sorted[0]];
  const remaining = sorted.slice(1);

  while (chosen.length < count && remaining.length) {
    let bestIdx = 0, bestD = -1;
    for (let i=0;i<remaining.length;i++) {
      const c = remaining[i].rgb;
      const d = chosen.reduce((acc, ch) => acc + dist(c, ch.rgb), 0);
      if (d > bestD) { bestD = d; bestIdx = i; }
    }
    chosen.push(remaining.splice(bestIdx,1)[0]);
  }
  return chosen;
}

// RGB -> LAB helpers (via XYZ)
function rgbToLab([r,g,b]){
  // sRGB to [0..1]
  r/=255; g/=255; b/=255;
  // gamma expand
  [r,g,b] = [r,g,b].map(u => u <= 0.04045 ? u/12.92 : Math.pow((u+0.055)/1.055, 2.4));
  let x = (r*0.4124 + g*0.3576 + b*0.1805) / 0.95047;
  let y = (r*0.2126 + g*0.7152 + b*0.0722) / 1.00000;
  let z = (r*0.0193 + g*0.1192 + b*0.9505) / 1.08883;
  const f = (t)=> t>0.008856 ? Math.cbrt(t) : (7.787*t) + 16/116;
  const fx=f(x), fy=f(y), fz=f(z);
  return [ (116*fy)-16, 500*(fx-fy), 200*(fy-fz) ];
}

// Compose a downloadable PNG of the final card (art + swatches + frame)
async function composeExport(colors){
  const canvas = exportCanvas;
  const ctx = canvas.getContext('2d');

  // target size (scaled up for nice print-ish quality)
  const W = canvas.width, H = canvas.height;
  // draw art
  await new Promise(res => {
    // ensure it's loaded (already is)
    res();
  });
  // draw the art stretched to canvas
  // ctx.drawImage(artEl, 0, 0, W, H);
  function drawCover(ctx, img, W, H) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const scale = Math.max(W / iw, H / ih);
  const tw = iw * scale;
  const th = ih * scale;
  const x = (W - tw) / 2;
  const y = (H - th) / 2;
  ctx.drawImage(img, x, y, tw, th);
}

// ...
drawCover(ctx, artEl, W, H);

  // draw swatches column
  const padding = 28;
  const swW = 150;
  const swH = 90;
  const gap = 16;
  const startY = padding;
  const x = padding;

  colors.forEach((c, i) => {
    const y = startY + i * (swH + gap);
    // rounded rect
    roundRect(ctx, x, y, swW, swH, 16);
    ctx.fillStyle = c.hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.stroke();

    // hex label
    ctx.font = 'bold 28px Inter, system-ui, sans-serif';
    ctx.fillStyle = getTextColor(c.rgb);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.hex, x + swW/2, y + swH/2);
  });

  // frame border
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(234, 219, 186, 0.9)';
  roundRect(ctx, 12, 12, W-24, H-24, 28);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x+r, y);
  ctx.lineTo(x+w-r, y);
  ctx.quadraticCurveTo(x+w, y, x+w, y+r);
  ctx.lineTo(x+w, y+h-r);
  ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
  ctx.lineTo(x+r, y+h);
  ctx.quadraticCurveTo(x, y+h, x, y+h-r);
  ctx.lineTo(x, y+r);
  ctx.quadraticCurveTo(x, y, x+r, y);
  ctx.closePath();
}

generateBtn.addEventListener('click', generateCard);
downloadBtn.addEventListener('click', () => {
  exportCanvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fantasy-postcard.png';
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
});

// Generate on page load (new session each refresh)
window.addEventListener('load', generateCard);
