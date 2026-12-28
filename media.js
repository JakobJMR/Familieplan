// Bilder og QR-koder: krymping, miniatyrer, lese QR fra bilde, lage QR-etiketter.

let extras = null;
const loadExtras = async () => (extras ||= await import('./vendor/extras.js'));

function loadImage(fileOrBlob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(fileOrBlob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Kunne ikke lese bildet.'));
    };
    img.src = url;
  });
}

function drawScaled(img, max) {
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return c;
}

/** Krymper et bilde til maks `max` piksler (JPEG). Returnerer File. */
export async function compressImage(file, max = 1400, quality = 0.75) {
  const img = await loadImage(file);
  const c = drawScaled(img, max);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', quality));
  return new File([blob], (file.name || 'bilde').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}

/** Liten miniatyr som data-URL (lagres rett i dokumentet, ca. 5–15 kB). */
export async function thumbnail(file, max = 200) {
  const img = await loadImage(file);
  return drawScaled(img, max).toDataURL('image/jpeg', 0.7);
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(new Error('Kunne ikke lese fila.'));
    r.readAsDataURL(blob);
  });
}

/**
 * Klipper ut midten av bildet og tegner det så stort som `max` tillater.
 * En QR-kode på en side i en bruksanvisning fyller sjelden mer enn en liten
 * del av bildet, og da forsvinner den når hele bildet skaleres ned.
 */
function drawCrop(img, frac, max) {
  const sw = img.naturalWidth * frac;
  const sh = img.naturalHeight * frac;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = (img.naturalHeight - sh) / 2;
  const scale = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * scale));
  c.height = Math.max(1, Math.round(sh * scale));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

const decodeCanvas = (jsQR, c) => {
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
  return jsQR(d.data, d.width, d.height, { inversionAttempts: 'attemptBoth' })?.data || null;
};

/**
 * Leser en QR-kode fra et bilde. Returnerer teksten eller null.
 *
 * Prøver flere utsnitt og oppløsninger. Den gamle versjonen skalerte alltid
 * ned til 1000 piksler først, og da blir en liten kode i et stort bilde
 * uleselig – det er grunnen til at skanning av bruksanvisninger feilet.
 */
export async function readQR(file) {
  const img = await loadImage(file);

  // Native leser (Android/Chrome) først – raskest og mest treffsikker
  if ('BarcodeDetector' in window) {
    try {
      const det = new window.BarcodeDetector({ formats: ['qr_code'] });
      const r = await det.detect(img);
      if (r[0]?.rawValue) return r[0].rawValue;
    } catch {
      /* fall tilbake til jsQR */
    }
  }

  const { jsQR } = await loadExtras();
  // Full oppløsning først (taket holder oss unna Safaris grense for lerretstørrelse),
  // så stadig trangere midtutsnitt, og til slutt nedskalerte varianter.
  const forsok = [
    () => drawScaled(img, 2600),
    () => drawCrop(img, 0.6, 1600),
    () => drawCrop(img, 0.35, 1200),
    () => drawScaled(img, 1600),
    () => drawScaled(img, 1000),
    () => drawScaled(img, 600),
  ];
  for (const lag of forsok) {
    try {
      const tekst = decodeCanvas(jsQR, lag());
      if (tekst) return tekst;
    } catch {
      /* for stort lerret e.l. – prøv neste */
    }
  }
  return null;
}

/**
 * Åpner kameraet og leser QR-koder fortløpende. Returnerer teksten, eller
 * null hvis brukeren avbryter. Kaster hvis kameraet ikke er tilgjengelig,
 * slik at den som kaller kan tilby bilde-varianten i stedet.
 */
export async function scanQRLive() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Kameraet er ikke tilgjengelig i denne nettleseren.');

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false,
    });
  } catch (e) {
    if (e?.name === 'NotAllowedError') throw new Error('Du må gi appen tilgang til kameraet for å skanne.');
    throw new Error('Fikk ikke åpnet kameraet. Du kan ta bilde av koden i stedet.');
  }

  const { jsQR } = await loadExtras();
  const detector = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;

  const wrap = document.createElement('div');
  wrap.className = 'qr-scan';
  wrap.innerHTML = `
    <video playsinline muted autoplay></video>
    <div class="qr-frame"></div>
    <p class="qr-tip">Hold kameraet rolig over QR-koden</p>
    <button type="button" class="btn ghost qr-cancel">Avbryt</button>`;
  document.body.appendChild(wrap);

  const video = wrap.querySelector('video');
  video.srcObject = stream;
  await video.play().catch(() => {});

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  return new Promise((resolve) => {
    let stoppet = false;
    const avslutt = (verdi) => {
      if (stoppet) return;
      stoppet = true;
      stream.getTracks().forEach((t) => t.stop());
      wrap.remove();
      resolve(verdi);
    };
    wrap.querySelector('.qr-cancel').onclick = () => avslutt(null);

    const tick = async () => {
      if (stoppet) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        try {
          if (detector) {
            const r = await detector.detect(video);
            if (r[0]?.rawValue) return avslutt(r[0].rawValue);
          } else {
            // Midtutsnittet er der folk sikter, og gir flere piksler på koden
            const sw = video.videoWidth * 0.7;
            const sh = video.videoHeight * 0.7;
            canvas.width = Math.round(sw);
            canvas.height = Math.round(sh);
            ctx.drawImage(video, (video.videoWidth - sw) / 2, (video.videoHeight - sh) / 2, sw, sh, 0, 0, sw, sh);
            const d = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const kode = jsQR(d.data, d.width, d.height, { inversionAttempts: 'dontInvert' });
            if (kode?.data) return avslutt(kode.data);
          }
        } catch {
          /* hopp over denne ruta */
        }
      }
      setTimeout(tick, 120);
    };
    tick();
  });
}

/** SVG-markup for en QR-kode */
export async function qrSVG(text, cell = 4) {
  const { qrcode } = await loadExtras();
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
}

/** Knapp-HTML for å ta/velge bilde. accept styrer filtype. */
export const pickerInput = (attrs = '', accept = 'image/*') => `<input type="file" accept="${accept}" hidden ${attrs}>`;
