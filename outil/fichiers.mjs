// Conversion des fichiers déposés : GPX, FIT, photos (JPEG, HEIC, PNG...).
import sharp from 'sharp'; import exifr from 'exifr'; import convertir from 'heic-convert'; import { lireGPX } from '../site/js/gpx.js';
import { fcValide } from '../site/js/cardio-calcul.js';
// Limites de zones enregistrées par la montre : [bas Z1, haut Z1, haut Z2, haut Z3, haut Z4, FC max]. Toute autre forme est ignorée.
export const zonesMontre = d => { for (const m of d.time_in_zone ?? []) { const b = m.hr_zone_high_boundary; if (Array.isArray(b) && b.length === 6 && b.every((v, i) => fcValide(v) && (!i || v > b[i - 1]))) return b.slice(1, 5).map(v => v); } return null; };
const TYPES = [[/trail/i, 'trail'], [/mountain_bik|vtt|mtb/i, 'vtt'], [/cycl|bik|velo/i, 'velo'], [/ski|snow/i, 'ski'], [/run|course/i, 'course'], [/hik|walk|mountaineer|randonn/i, 'rando']];
export const activiteDepuis = t => TYPES.find(([r]) => r.test(t ?? ''))?.[1] ?? 'rando';
export async function lireTrace(buf) {
  if (buf.length > 12 && buf.toString('latin1', 8, 12) === '.FIT') {
    const { default: P } = await import('fit-file-parser'); const F = P.default ?? P;
    const d = await new Promise((ok, non) => new F({ force: true, mode: 'list', elapsedRecordField: false }).parse(buf, (e, r) => e ? non(new Error('Fichier FIT illisible.')) : ok(r)));
    const pts = (d.records ?? []).filter(r => Number.isFinite(r.position_lat) && Number.isFinite(r.position_long)).map(r => ({ lat: r.position_lat, lon: r.position_long, ele: r.enhanced_altitude ?? r.altitude ?? null, t: r.timestamp ? +new Date(r.timestamp) : null, ...(fcValide(r.heart_rate) ? { fc: fcValide(r.heart_rate) } : {}) }));
    if (pts.length < 2) throw new Error('Ce fichier FIT ne contient pas de trace.'); const km = d.sessions?.[0]; 
    // selon la version, l'altitude FIT est donnée en kilomètres : on la ramène en mètres
    const enKm = pts.every(p => p.ele == null || Math.abs(p.ele) < 9) && pts.some(p => p.ele); if (enKm) for (const p of pts) if (p.ele != null) p.ele *= 1000;
    return { nom: null, type: `${km?.sport ?? ''} ${km?.sub_sport ?? ''}`, segments: [pts], points: pts, zonesMontre: zonesMontre(d) };
  }
  return lireGPX(buf.toString('utf8').replace(/^\uFEFF/, ''));
}
const estHeic = b => b.toString('latin1', 4, 8) === 'ftyp' && /hei|hev|mif1|msf1/.test(b.toString('latin1', 8, 32));
export async function lirePhoto(buf) {
  const e = await exifr.parse(buf, { reviveValues: false, gps: true, exif: true, tiff: true, pick: ['DateTimeOriginal', 'CreateDate', 'OffsetTimeOriginal', 'OffsetTime', 'GPSLatitude', 'GPSLongitude', 'GPSLatitudeRef', 'GPSLongitudeRef', 'Orientation'] }).catch(() => null) ?? {};
  let img = buf; if (estHeic(buf)) img = Buffer.from(await convertir({ buffer: buf, format: 'JPEG', quality: .93 })); // l'orientation est déjà appliquée
  const base = sharp(img, { failOn: 'error' }).rotate(); // sharp retire toutes les métadonnées à l'export
  const [grande, petite] = await Promise.all([base.clone().resize({ width: 2000, height: 1500, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(), base.clone().resize(480, 360, { fit: 'cover' }).webp({ quality: 74 }).toBuffer()]);
  const brut = String(e.DateTimeOriginal ?? e.CreateDate ?? ''), m = brut.match(/^(\d{4})[:-](\d\d)[:-](\d\d)[ T](\d\d:\d\d:\d\d)/), dec = String(e.OffsetTimeOriginal ?? e.OffsetTime ?? '').match(/^([+-]\d\d:\d\d|Z)/)?.[1] ?? null;
  const ok = Number.isFinite(e.latitude) && Number.isFinite(e.longitude) && (e.latitude || e.longitude);
  return { grande, petite, heure: m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}` : null, decalage: dec, lat: ok ? e.latitude : null, lon: ok ? e.longitude : null };
}
// Heure de prise de vue en temps universel. Sans fuseau dans la photo : heure de Paris/Madrid (été ou hiver).
export function instant(heure, decalage, zone = 'Europe/Paris') {
  if (!heure) return null; if (decalage) return Date.parse(heure + decalage);
  const u = Date.parse(heure + 'Z'); const ecart = t => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(t).map(x => [x.type, x.value])); return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`) - t; };
  return u - ecart(u - ecart(u));
}
