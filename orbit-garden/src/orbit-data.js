import * as satellite from "satellite.js";

const ISS_URL = "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle";
const STARLINK_URL = "https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle";
const VISUAL_URL = "https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle";

// Challenge round targets, matched by name against the live TLE pool.
const TARGET_DEFS = [
  { match: "ISS (ZARYA)", short: "ISS" },
  { match: "CSS (TIANHE", short: "TIANGONG" },
  { match: "HST", short: "HUBBLE" },
  { match: "NOAA 19", short: "NOAA 19" },
  { match: "TERRA", short: "TERRA" },
  { match: "AQUA", short: "AQUA" },
];

const EARTH_RADIUS_KM = 6371;
const SCENE_EARTH_RADIUS = 2.2;
const MAX_STARLINKS = 1800;

const FALLBACK_ISS = {
  name: "ISS (demo orbit)",
  line1: "1 25544U 98067A   24180.46394648  .00016717  00000+0  30491-3 0  9990",
  line2: "2 25544  51.6397 275.8417 0009418  64.3854  51.3723 15.50060461459585",
};

export const layerDefaults = {
  starlink: true,
  issTrail: true,
  night: true,
  atmosphere: true,
};

function parseTle(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const records = [];

  for (let index = 0; index < lines.length - 2; index += 3) {
    const name = lines[index].replace(/^0 /, "");
    const line1 = lines[index + 1];
    const line2 = lines[index + 2];
    if (line1?.startsWith("1 ") && line2?.startsWith("2 ")) {
      records.push({ name, line1, line2 });
    }
  }

  return records;
}

async function fetchTle(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Orbit feed returned ${response.status}`);
    return await response.text();
  } finally {
    window.clearTimeout(timeout);
  }
}

function recordToSat(record) {
  try {
    return {
      ...record,
      satrec: satellite.twoline2satrec(record.line1, record.line2),
      kind: "tle",
    };
  } catch {
    return null;
  }
}

export async function loadOrbitCatalog() {
  try {
    const [issText, starlinkText, visualText] = await Promise.all([
      fetchTle(ISS_URL),
      fetchTle(STARLINK_URL),
      fetchTle(VISUAL_URL).catch(() => ""),
    ]);

    const pool = [...parseTle(issText), ...parseTle(visualText)];
    const targets = [];
    TARGET_DEFS.forEach((def) => {
      const record = pool.find((item) => item.name.toUpperCase().includes(def.match));
      if (!record) return;
      const sat = recordToSat(record);
      if (sat) targets.push({ ...sat, short: def.short });
    });
    if (!targets.length) {
      const sat = recordToSat(FALLBACK_ISS) ?? makeDemoIss();
      targets.push({ ...sat, short: "ISS" });
    }

    const starlinks = parseTle(starlinkText)
      .filter((item) => item.name.toUpperCase().includes("STARLINK"))
      .slice(0, MAX_STARLINKS)
      .map(recordToSat)
      .filter(Boolean);

    return {
      source: "live",
      updatedAt: new Date().toISOString(),
      iss: targets[0],
      targets,
      starlinks,
    };
  } catch {
    return makeDemoCatalog();
  }
}

export function propagateSatellite(item, date) {
  if (item.kind === "demo") return propagateDemo(item, date);

  const result = satellite.propagate(item.satrec, date);
  if (!result.position) return null;

  const gmst = satellite.gstime(date);
  const geodetic = satellite.eciToGeodetic(result.position, gmst);
  const lat = satellite.degreesLat(geodetic.latitude);
  const lon = satellite.degreesLong(geodetic.longitude);
  const altitude = Math.max(150, geodetic.height);
  const speed = result.velocity
    ? Math.hypot(result.velocity.x, result.velocity.y, result.velocity.z)
    : 7.66;

  return {
    lat,
    lon,
    altitude,
    speed,
    vector: latLonAltitudeToVector(lat, lon, altitude),
  };
}

export function headingBetween(from, to) {
  if (!from || !to) return "NE";
  const dLat = to.lat - from.lat;
  let dLon = to.lon - from.lon;
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;
  return `${dLat >= 0 ? "N" : "S"}${dLon >= 0 ? "E" : "W"}`;
}

export function sampleOrbitTrack(item, date, samples = 160, trailing = false) {
  const periodMinutes =
    item.kind === "demo"
      ? item.periodMinutes
      : item.satrec?.no
        ? (2 * Math.PI) / item.satrec.no
        : 92.8;
  const startMs = trailing ? date.getTime() - periodMinutes * 60000 : date.getTime();
  const points = [];

  for (let index = 0; index <= samples; index += 1) {
    const sampleDate = new Date(startMs + (index / samples) * periodMinutes * 60000);
    const position = propagateSatellite(item, sampleDate);
    if (position) points.push(position.vector);
  }

  return points;
}

function unitVectorFromLatLon(lat, lon) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return {
    x: -Math.sin(phi) * Math.cos(theta),
    y: Math.cos(phi),
    z: Math.sin(phi) * Math.sin(theta),
  };
}

// Subsolar point (where the sun is at zenith) from a low-precision solar
// ephemeris plus GMST — good to a fraction of a degree, plenty for a terminator.
export function subsolarPoint(date) {
  const days = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const rad = Math.PI / 180;
  const meanLongitude = (280.46 + 0.9856474 * days) % 360;
  const meanAnomaly = ((357.528 + 0.9856003 * days) % 360) * rad;
  const eclipticLongitude =
    (meanLongitude + 1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) * rad;
  const obliquity = (23.439 - 0.0000004 * days) * rad;
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude));
  const rightAscension = Math.atan2(
    Math.cos(obliquity) * Math.sin(eclipticLongitude),
    Math.cos(eclipticLongitude),
  );
  const gmst = satellite.gstime(date);
  let lon = (rightAscension - gmst) * (180 / Math.PI);
  lon = ((lon + 540) % 360) - 180;
  return { lat: declination * (180 / Math.PI), lon };
}

export function sunDirection(date) {
  const sun = subsolarPoint(date);
  return unitVectorFromLatLon(sun.lat, sun.lon);
}

// Sub-lunar point from a truncated lunar ephemeris (largest longitude/latitude
// terms only) — accurate to a degree or two, which is plenty for scenery. The
// scene lights the moon with the same sun as Earth, so the phase is real.
export function moonPosition(date) {
  const days = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const rad = Math.PI / 180;
  const meanLongitude = (218.316 + 13.176396 * days) * rad;
  const meanAnomaly = (134.963 + 13.064993 * days) * rad;
  const latitudeArgument = (93.272 + 13.22935 * days) * rad;
  const eclipticLongitude = meanLongitude + 6.289 * rad * Math.sin(meanAnomaly);
  const eclipticLatitude = 5.128 * rad * Math.sin(latitudeArgument);
  const distanceKm = 385001 - 20905 * Math.cos(meanAnomaly);
  const obliquity = (23.439 - 0.0000004 * days) * rad;
  const declination = Math.asin(
    Math.sin(eclipticLatitude) * Math.cos(obliquity) +
      Math.cos(eclipticLatitude) * Math.sin(obliquity) * Math.sin(eclipticLongitude),
  );
  const rightAscension = Math.atan2(
    Math.sin(eclipticLongitude) * Math.cos(obliquity) -
      Math.tan(eclipticLatitude) * Math.sin(obliquity),
    Math.cos(eclipticLongitude),
  );
  const gmst = satellite.gstime(date);
  let lon = (rightAscension - gmst) * (180 / Math.PI);
  lon = ((lon + 540) % 360) - 180;
  return { lat: declination * (180 / Math.PI), lon, distanceKm };
}

// Cylindrical umbra test: behind the terminator plane and inside Earth's shadow column.
export function isInShadow(item, date) {
  const position = propagateSatellite(item, date);
  if (!position) return false;
  const sun = sunDirection(date);
  const sat = unitVectorFromLatLon(position.lat, position.lon);
  const radius = EARTH_RADIUS_KM + position.altitude;
  const along = (sat.x * sun.x + sat.y * sun.y + sat.z * sun.z) * radius;
  if (along > 0) return false;
  const perpendicularSq = radius * radius - along * along;
  return perpendicularSq < EARTH_RADIUS_KM * EARTH_RADIUS_KM;
}

// Next moment the satellite crosses from sunlight into Earth's shadow.
export function findNextShadowEntry(item, fromDate, maxMinutes = 130) {
  const stepMs = 20000;
  let wasLit = !isInShadow(item, fromDate);
  let sawLit = wasLit;

  for (let offset = stepMs; offset <= maxMinutes * 60000; offset += stepMs) {
    const time = new Date(fromDate.getTime() + offset);
    const shadowed = isInShadow(item, time);
    if (!shadowed) sawLit = true;
    if (shadowed && wasLit && sawLit) {
      let low = time.getTime() - stepMs;
      let high = time.getTime();
      for (let i = 0; i < 6; i += 1) {
        const mid = (low + high) / 2;
        if (isInShadow(item, new Date(mid))) high = mid;
        else low = mid;
      }
      return new Date(high);
    }
    wasLit = !shadowed;
  }

  return null;
}

export function latLonAltitudeToVector(lat, lon, altitudeKm = 0) {
  const radius = SCENE_EARTH_RADIUS + (altitudeKm / EARTH_RADIUS_KM) * SCENE_EARTH_RADIUS * 5.8;
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);

  return {
    x: -radius * Math.sin(phi) * Math.cos(theta),
    y: radius * Math.cos(phi),
    z: radius * Math.sin(phi) * Math.sin(theta),
  };
}

export function locationHint(lat, lon, heading = "NE", label = "The ISS") {
  const ns = heading.startsWith("N") ? "north" : "south";
  const ew = heading.endsWith("E") ? "east" : "west";
  let region = "the Pacific";

  if (lon > 20 && lon < 130 && lat > -45 && lat < 35) region = "the Indian Ocean";
  if (lon > -25 && lon < 55 && lat > -35 && lat < 65) region = "Africa and Europe";
  if (lon > 55 && lon < 150 && lat > 5 && lat < 65) region = "Asia";
  if (lon > 110 || lon < -70) region = "the Pacific";
  if (lon > -130 && lon < -30 && lat > -55 && lat < 70) region = "the Americas";
  if (lat < -55) region = "Antarctica";

  return `${label} is over ${region}, moving ${ns}${ew}.`;
}

export function targetLabel(item) {
  if (!item?.short || item.short === "ISS") return "The ISS";
  return item.short.charAt(0) + item.short.slice(1).toLowerCase();
}

function makeDemoCatalog() {
  const starlinks = Array.from({ length: 1400 }, (_, index) => makeDemoStarlink(index));
  const targets = makeDemoTargets();
  return {
    source: "demo",
    updatedAt: new Date().toISOString(),
    iss: targets[0],
    targets,
    starlinks,
  };
}

function makeDemoTargets() {
  return [
    { ...makeDemoIss(), short: "ISS" },
    {
      kind: "demo",
      name: "TIANGONG",
      short: "TIANGONG",
      seed: 48274,
      inclination: 41.5,
      altitude: 389,
      periodMinutes: 92.2,
      phase: 0.12,
      raan: 118,
    },
    {
      kind: "demo",
      name: "HUBBLE",
      short: "HUBBLE",
      seed: 20580,
      inclination: 28.5,
      altitude: 538,
      periodMinutes: 95.4,
      phase: 0.61,
      raan: 214,
    },
    {
      kind: "demo",
      name: "NOAA 19",
      short: "NOAA 19",
      seed: 33591,
      inclination: 98.7,
      altitude: 870,
      periodMinutes: 102.1,
      phase: 0.34,
      raan: 40,
    },
  ];
}

function makeDemoIss() {
  return {
    kind: "demo",
    name: "ISS (demo orbit)",
    seed: 25544,
    inclination: 51.6,
    altitude: 418,
    periodMinutes: 92.9,
    phase: 0.42,
  };
}

function makeDemoStarlink(index) {
  const plane = index % 72;
  const slot = Math.floor(index / 72);
  return {
    kind: "demo",
    name: `STARLINK-${1000 + index}`,
    seed: index,
    inclination: 53 + ((plane % 6) - 2.5) * 0.35,
    altitude: 540 + ((slot % 7) - 3) * 8,
    periodMinutes: 95 + (plane % 9) * 0.08,
    phase: ((plane * 0.618 + slot * 0.091) % 1),
    raan: (plane / 72) * 360,
  };
}

function demoOrbitalSpeed(item) {
  const radiusKm = EARTH_RADIUS_KM + item.altitude;
  return (2 * Math.PI * radiusKm) / (item.periodMinutes * 60);
}

function propagateDemo(item, date) {
  const minutes = date.getTime() / 60000;
  const angle = ((minutes / item.periodMinutes + item.phase) % 1) * Math.PI * 2;
  const inclination = item.inclination * (Math.PI / 180);
  const raan = (item.raan ?? 32) * (Math.PI / 180);

  const xOrb = Math.cos(angle);
  const yOrb = Math.sin(angle) * Math.cos(inclination);
  const zOrb = Math.sin(angle) * Math.sin(inclination);

  const x = xOrb * Math.cos(raan) - yOrb * Math.sin(raan);
  const y = xOrb * Math.sin(raan) + yOrb * Math.cos(raan);
  const z = zOrb;
  const lon = Math.atan2(y, x) * (180 / Math.PI);
  const lat = Math.asin(z) * (180 / Math.PI);

  return {
    lat,
    lon,
    altitude: item.altitude,
    speed: demoOrbitalSpeed(item),
    vector: latLonAltitudeToVector(lat, lon, item.altitude),
  };
}
