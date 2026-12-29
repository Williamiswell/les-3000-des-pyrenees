// Météo passée d'une sortie : estimation par modèle, Open-Meteo (CC BY 4.0, gratuit sans clé pour un usage non commercial).
// Envoyé au service : position arrondie, altitude et date. Jamais de nom ni de trace.
const VAR = ['temperature_2m', 'apparent_temperature', 'wind_speed_10m', 'wind_gusts_10m', 'rain', 'showers', 'snowfall', 'cloud_cover'];
export async function relever(trace, demander = fetch) {
  const p = trace.points.filter(x => x.t != null); if (p.length < 2) return null; const t0 = p[0].t, t1 = p.at(-1).t, haut = p.reduce((m, x) => (x.ele ?? -1e9) > (m.ele ?? -1e9) ? x : m), jour = t => new Date(t).toISOString().slice(0, 10);
  const ancien = jour(t0) < '2022-01-01', base = ancien ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://historical-forecast-api.open-meteo.com/v1/forecast', H = 3600e3;
  const lieux = await Promise.all([['Départ', p[0]], ['Point le plus haut', haut]].map(async ([nom, x]) => {
    const q = new URLSearchParams({ latitude: x.lat.toFixed(3), longitude: x.lon.toFixed(3), ...(x.ele == null ? {} : { elevation: Math.round(x.ele) }), start_date: jour(t0), end_date: jour(t1 + H), hourly: VAR.filter(v => !ancien || v !== 'showers').join(), timezone: 'UTC', wind_speed_unit: 'kmh' });
    const r = await demander(`${base}?${q}`, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`Open-Meteo : ${r.status}`); const h = (await r.json()).hourly, n = v => v == null ? null : Math.round(v * 10) / 10;
    const heures = h.time.map((t, i) => ({ t: `${t}:00Z`, temperature: n(h.temperature_2m[i]), ressenti: n(h.apparent_temperature[i]), vent: n(h.wind_speed_10m[i]), rafales: n(h.wind_gusts_10m[i]), pluie: h.rain[i] == null ? null : n(h.rain[i] + (h.showers?.[i] ?? 0)), neige: n(h.snowfall[i]), nuages: n(h.cloud_cover[i]) })).filter(e => Date.parse(e.t) >= Math.floor(t0 / H) * H && Date.parse(e.t) <= Math.ceil(t1 / H) * H);
    if (!heures.length || heures.every(e => e.temperature == null)) throw new Error('Open-Meteo : pas encore de données pour cette date');
    return { nom, altitude: x.ele == null ? null : Math.round(x.ele), passage: new Date(x.t).toISOString(), heures };
  }));
  return { source: ancien ? 'Open-Meteo, réanalyse historique' : 'Open-Meteo, prévisions historiques', releve: new Date().toISOString().slice(0, 10), lieux };
}
