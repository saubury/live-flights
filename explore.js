// Explore mode (prototype, public site with ?explore): replay any finished
// Sydney day by querying its Parquet file in the browser with DuckDB-WASM.
// Produces the same {start, end, legs} payload as webapp/server.py's
// /api/replay, so sky.js renders it with its existing day-replay path.

const DUCKDB_VERSION = "1.32.0";
const DUCKDB_ESM = `https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@${DUCKDB_VERSION}/+esm`;
const LEG_GAP_SECONDS = 900; // same as server.py: unseen this long starts a new flight

export const timings = {}; // ms per step of the last load, for the on-screen readout

let base = "";
let indexPromise, icaoPromise, dbPromise;

export function init(dataBase) {
  base = dataBase.replace(/\/$/, "");
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
}

// [{date, files, bytes}], newest first.
export function days() {
  indexPromise ??= getJson(`${base}/sky/days/index.json`).then((j) => j.days);
  return indexPromise;
}

function icaoTypes() {
  icaoPromise ??= getJson(`${base}/sky/icao_types.json`);
  return icaoPromise;
}

async function connection() {
  dbPromise ??= (async () => {
    const t0 = performance.now();
    const duckdb = await import(DUCKDB_ESM);
    const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
    // Workers can't load cross-origin scripts directly; wrap the CDN worker in a same-origin blob.
    const workerUrl = URL.createObjectURL(new Blob([`importScripts("${bundle.mainWorker}");`], { type: "text/javascript" }));
    const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
    await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
    URL.revokeObjectURL(workerUrl);
    const conn = await db.connect();
    timings.duckdb_init = Math.round(performance.now() - t0);
    return conn;
  })();
  return dbPromise;
}

async function query(sql) {
  const conn = await connection();
  const table = await conn.query(sql);
  const cols = table.schema.fields.map((f) => f.name);
  const data = cols.map((c) => Array.from(table.getChild(c))); // iterating keeps NULLs as null
  const rows = new Array(table.numRows);
  for (let i = 0; i < rows.length; i++) {
    const r = {};
    for (let j = 0; j < cols.length; j++) r[cols[j]] = data[j][i];
    rows[i] = r;
  }
  return rows;
}

async function source(date) {
  const day = (await days()).find((d) => d.date === date);
  if (!day) throw new Error(`no export for ${date}`);
  const urls = day.files.map((f) => `'${base}/${f}'`).join(", ");
  return `read_parquet([${urls}])`;
}

// Python's round(): exact ties (values like 0.25 or -34.078125, which doubles
// hold exactly) go to the even digit; toFixed alone would round them away from zero.
function round(x, n) {
  const [ip, fp = ""] = Math.abs(x).toFixed(n + 30).split(".");
  if (/^50*$/.test(fp.slice(n))) {
    const last = n ? Number(fp[n - 1]) : Number(ip[ip.length - 1]);
    if (last % 2 === 0) return Number(`${x < 0 ? "-" : ""}${ip}.${fp.slice(0, n)}`);
  }
  return Number(x.toFixed(n));
}
const pyRound = (x) => round(x, 0);

// Port of server.py _build_legs: split each aircraft's reports (sorted by hex,
// ts) into flights at a 15-minute gap or a callsign change.
export function buildLegs(rows, icao) {
  const legs = [];
  let cur = null;
  for (const r of rows) {
    const t = r.ts - (r.sp || 0);
    const flight = r.flight || "";
    if (cur !== null && cur.hex === r.hex) {
      const dt = t - cur._last;
      if (dt < 0.5) continue;
      const renamed = Boolean(flight && cur.flight && flight !== cur.flight);
      if (dt > LEG_GAP_SECONDS || renamed) {
        if (renamed && dt <= 90) cur.cut = 1;
        cur = null;
      }
    } else {
      cur = null;
    }
    if (cur === null) {
      cur = { hex: r.hex, flight: "", type: "", reg: "", desc: "", category: "", squawk: "",
        t: [], lat: [], lon: [], alt: [], g: [], gs: [], track: [], vr: [] };
      legs.push(cur);
    }
    cur._last = t;
    cur.flight = flight || cur.flight;
    cur.category = r.category || cur.category;
    cur.squawk = r.squawk || cur.squawk;
    cur.type = (r.t || cur.type || "").trim();
    cur.reg = (r.r || cur.reg || "").trim();
    cur.desc = (r.desc || cur.desc || "").trim();
    cur.t.push(t);
    cur.lat.push(round(r.lat, 5));
    cur.lon.push(round(r.lon, 5));
    cur.alt.push(r.alt);
    cur.g.push(r.on_ground ? 1 : 0);
    cur.gs.push(r.gs == null ? null : pyRound(r.gs));
    cur.track.push(r.track == null ? null : pyRound(r.track));
    cur.vr.push(r.baro_rate);
  }
  const out = legs.filter((leg) => leg.t.length >= 2);
  for (const leg of out) {
    delete leg._last;
    const [name, shape, wake] = icao[leg.type.toUpperCase()] || ["", "", ""];
    leg.desc = leg.desc || name;
    leg.shape = shape;
    leg.wake = wake;
    if (!leg.g.some(Boolean)) delete leg.g;
  }
  return out;
}

// Same payload as /api/replay?date=…&hours=…
export async function loadDay(date, hours) {
  for (const k of Object.keys(timings)) if (k !== "duckdb_init") delete timings[k];
  const [src, icao] = await Promise.all([source(date), icaoTypes(), connection()]);
  let t0 = performance.now();
  const where = hours ? `WHERE ts >= (SELECT max(ts) FROM ${src}) - ${Number(hours) * 3600}` : "";
  const rows = await query(`
    SELECT ts, sp, hex, flight, lat, lon, alt, on_ground, gs, track, baro_rate, category, squawk, t, r, "desc"
    FROM ${src} ${where} ORDER BY hex, ts`);
  timings.query = Math.round(performance.now() - t0);
  timings.rows = rows.length;

  t0 = performance.now();
  const legs = buildLegs(rows, icao);
  if (!legs.length) return { start: 0, end: 0, legs: [] };
  const start = Math.floor(Math.min(...legs.map((leg) => leg.t[0])));
  for (const leg of legs) leg.t = leg.t.map((t) => round(t - start, 1));
  legs.sort((a, b) => a.t[0] - b.t[0]);
  const end = start + Math.floor(Math.max(...legs.map((leg) => leg.t[leg.t.length - 1]))) + 1;
  timings.build = Math.round(performance.now() - t0);
  return { start, end, legs };
}

// One aggregate query, to show what ad-hoc SQL in the browser can add.
export async function dayStats(date) {
  const src = await source(date);
  const t0 = performance.now();
  const [busy] = await query(`
    SELECT CAST(floor(ts / 3600) * 3600 AS DOUBLE) AS hour, count(DISTINCT hex)::INTEGER AS aircraft
    FROM ${src} GROUP BY 1 ORDER BY 2 DESC LIMIT 1`);
  const [top] = await query(`
    SELECT t AS type, count(DISTINCT hex)::INTEGER AS aircraft
    FROM ${src} WHERE t IS NOT NULL AND trim(t) <> '' GROUP BY 1 ORDER BY 2 DESC LIMIT 1`);
  timings.stats = Math.round(performance.now() - t0);
  return { busiestHour: busy?.hour, busiestAircraft: busy?.aircraft, topType: top?.type, topTypeAircraft: top?.aircraft };
}
