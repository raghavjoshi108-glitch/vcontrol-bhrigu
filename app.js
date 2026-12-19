/**
 * Bhrigu Saral Paddhati (BSP) Engine v4.0 - Core Application Logic
 * Includes Typeable Place of Birth (City/District/State/Country) Search + Multi-Ayanamsha
 * Verified against index.html & bsp-rules.js (v4.0)
 * Created by Raghav B Joshi
 */

const AYANAMSHA_CONFIG = {
  // Swiss Ephemeris J2000.0 (JD 2451545.0) mean ayanamsha anchors in degrees
  lahiri:      { label: "Lahiri",      j2000Deg: 23 + 51 / 60 + 25.5324 / 3600 }, // 23° 51' 25.53" (IAE / Chitra Paksha)
  raman:       { label: "Raman",       j2000Deg: 22 + 24 / 60 + 38.60 / 3600 },   // 22° 24' 38.60" (B.V. Raman)
  kp:          { label: "KP",          j2000Deg: 23 + 45 / 60 + 25.20 / 3600 },   // 23° 45' 25.20" (Krishnamurti)
  yukteshwar:  { label: "Yukteshwar",  j2000Deg: 22 + 28 / 60 + 15.00 / 3600 },   // 22° 28' 15.00" (Sri Yukteshwar)
  true_chitra: { label: "True Chitra", j2000Deg: 23 + 50 / 60 + 30.80 / 3600 },   // 23° 50' 30.80" (Spica at 180°00')
  sayana:      { label: "Sayana (0°)", j2000Deg: 0 }
};

function hydrateChart(rawChart) {
  const chart = JSON.parse(JSON.stringify(rawChart));
  chart.ayanamsha = chart.ayanamsha || "lahiri";
  chart.planets = (chart.planets || []).map(p => {
    const meta = PLANETS.find(pl => pl.id === p.id) || {};
    return {
      ...meta,
      ...p,
      name: p.name || meta.name || p.id,
      symbol: p.symbol || meta.symbol || p.id.slice(0, 2),
      color: p.color || meta.color || "#F59E0B",
      retrograde: Boolean(p.retrograde)
    };
  });
  return chart;
}

const AppState = {
  currentChart: hydrateChart(PRESET_CHARTS["steve-jobs"]),
  chartView: "north", // 'north' | 'south'
  overlayMode: "bsp", // 'bsp' | 'trines'
  activeTab: "chart",
  selectedHouse: 1,
  selectedPlanetRay: "ALL", // 'ALL' | planetId | 'NONE'
  selectedAge: 36,
  marriageCareerSubView: "career", // 'career' | 'marriage' | 'both'
  filterRulePlanet: "ALL",
  searchRuleQuery: "",
  savedCharts: [],
  evaluatedRules: []
};

// Safe DOM helpers
const $ = id => document.getElementById(id);
const setText = (id, text) => { const el = $(id); if (el) el.textContent = text; };
const setHTML = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };

// ==========================================================================
// 1. ASTROLOGICAL, EXACT AYANAMSHA & KEPLERIAN EPHEMERIS ENGINE
// ==========================================================================

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const norm360 = x => ((x % 360) + 360) % 360;

function getHouseFromSign(planetSign, lagnaSign) {
  return ((planetSign - lagnaSign + 12) % 12) + 1;
}

function getSignFromHouse(houseNumber, lagnaSign) {
  return ((lagnaSign - 1 + houseNumber - 1) % 12) + 1;
}

function getAbsoluteLongitude(sign, degree) {
  return norm360((sign - 1) * 30 + degree);
}

function formatDegMin(deg) {
  const norm = norm360(deg);
  let d = Math.floor(norm);
  let m = Math.round((norm - d) * 60);
  if (m === 60) { m = 0; d = (d + 1) % 360; }
  return `${String(d).padStart(2, "0")}°${String(m).padStart(2, "0")}'`;
}

function formatDMS(deg) {
  const norm = norm360(deg);
  let d = Math.floor(norm);
  const mFloat = (norm - d) * 60;
  let m = Math.floor(mFloat);
  let s = Math.round((mFloat - m) * 60);
  if (s === 60) { s = 0; m += 1; }
  if (m === 60) { m = 0; d = (d + 1) % 360; }
  return `${String(d).padStart(2, "0")}° ${String(m).padStart(2, "0")}' ${String(s).padStart(2, "0")}"`;
}

/**
 * Exact Julian Day (UT) from DOB (YYYY-MM-DD), TOB (HH:MM:SS), and TZ offset (hours)
 */
function computeJulianDay(dobStr, tobStr = "12:00:00", tzHours = 0) {
  let [y, m, d] = (dobStr || "2000-01-01").split("-").map(Number);
  if (!y || !m || !d) { y = 2000; m = 1; d = 1; }
  const tParts = (tobStr || "12:00:00").split(":").map(Number);
  const hh = tParts[0] || 0;
  const mm = tParts[1] || 0;
  const ss = tParts[2] || 0;
  const ut = hh + mm / 60 + ss / 3600 - (Number(tzHours) || 0);

  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + ut / 24 + B - 1524.5;
}

/**
 * Exact Apparent Ayanamsha (Swiss Ephemeris J2000 anchors + IAU-1976 cubic precession + nutation)
 */
function getAyanamshaValueFromJD(systemKey, jd) {
  if (systemKey === "sayana") return 0;
  const cfg = AYANAMSHA_CONFIG[systemKey] || AYANAMSHA_CONFIG.lahiri;
  const T = (jd - 2451545.0) / 36525.0; // Julian centuries from J2000.0
  // IAU 1976 general precession in longitude (degrees)
  const prec = (5029.0966 * T + 1.11113 * T * T - 0.000006 * T * T * T) / 3600.0;
  // Nutation in longitude (degrees)
  const omega = norm360(125.04452 - 1934.136261 * T) * DEG2RAD;
  const lSun = norm360(280.4665 + 36000.7698 * T) * DEG2RAD;
  const dpsi = (-17.20 * Math.sin(omega) - 1.32 * Math.sin(2 * lSun)) / 3600.0;
  return Math.max(0, cfg.j2000Deg + prec + dpsi);
}

function getAyanamshaValue(systemKey, dobStr, tobStr = "12:00:00", tzHours = 0) {
  if (systemKey === "sayana") return 0;
  const jd = computeJulianDay(dobStr, tobStr, tzHours);
  return getAyanamshaValueFromJD(systemKey, jd);
}

function shiftChartAyanamsha(chart, newSystemKey) {
  const oldSystemKey = chart.ayanamsha || "lahiri";
  if (oldSystemKey === newSystemKey) return;
  const jd = computeJulianDay(chart.dob, chart.tob, chart.tz);
  const oldAyan = getAyanamshaValueFromJD(oldSystemKey, jd);
  const newAyan = getAyanamshaValueFromJD(newSystemKey, jd);
  const delta = oldAyan - newAyan; // sidereal = tropical - ayanamsha

  const lagnaLong = norm360(getAbsoluteLongitude(chart.lagna.sign, chart.lagna.degree) + delta);
  chart.lagna.sign = Math.floor(lagnaLong / 30) + 1;
  chart.lagna.degree = lagnaLong % 30;

  chart.planets.forEach(p => {
    const pLong = norm360(getAbsoluteLongitude(p.sign, p.degree) + delta);
    p.sign = Math.floor(pLong / 30) + 1;
    p.degree = pLong % 30;
  });

  chart.ayanamsha = newSystemKey;
}

function getNakshatraDetails(totalDegree) {
  const normDeg = norm360(totalDegree);
  const nakIndex = Math.floor(normDeg / (360 / 27));
  const pada = Math.floor((normDeg % (360 / 27)) / (360 / 108)) + 1;
  return {
    name: NAKSHATRAS[nakIndex] || "Ashwini",
    index: nakIndex + 1,
    pada
  };
}

function calculateBhriguBindu(rahuLong, moonLong, lagnaSign) {
  const arc = (moonLong - rahuLong + 360) % 360;
  const bbLong = (rahuLong + arc / 2) % 360;
  const bbSign = Math.floor(bbLong / 30) + 1;
  const bbDegree = bbLong % 30;
  const bbHouse = getHouseFromSign(bbSign, lagnaSign);
  const nakshatra = getNakshatraDetails(bbLong);

  return {
    longitude: bbLong,
    sign: bbSign,
    signName: SIGNS[bbSign - 1].name,
    sanskritSign: SIGNS[bbSign - 1].sanskrit,
    degree: bbDegree,
    house: bbHouse,
    nakshatra: nakshatra.name,
    pada: nakshatra.pada
  };
}

function calculateUpapadaLagna(chart) {
  const h12Sign = getSignFromHouse(12, chart.lagna.sign);
  const h12LordName = SIGNS[h12Sign - 1].lord;
  const lordPlanet = chart.planets.find(p => p.id === h12LordName);
  const lordSign = lordPlanet ? lordPlanet.sign : h12Sign;

  const dist = (lordSign - h12Sign + 12) % 12;
  let ulSign = ((lordSign - 1 + dist) % 12) + 1;
  if (ulSign === h12Sign || ulSign === ((h12Sign - 1 + 6) % 12) + 1) {
    ulSign = ((ulSign - 1 + 9) % 12) + 1; // 10th exception
  }

  const ulHouse = getHouseFromSign(ulSign, chart.lagna.sign);
  const secondFromUlSign = getSignFromHouse(2, ulSign);
  const secondFromUlHouse = getHouseFromSign(secondFromUlSign, chart.lagna.sign);

  return {
    sign: ulSign,
    signName: SIGNS[ulSign - 1].name,
    lord: SIGNS[ulSign - 1].lord,
    house: ulHouse,
    secondFromUlSign,
    secondFromUlName: SIGNS[secondFromUlSign - 1].name,
    secondFromUlHouse
  };
}

function buildHouseMap(chart) {
  const lagnaSign = chart.lagna.sign;
  const houses = [];

  for (let h = 1; h <= 12; h++) {
    const signNum = getSignFromHouse(h, lagnaSign);
    const signObj = SIGNS[signNum - 1];
    const houseInfo = HOUSES_INFO[h - 1];

    houses.push({
      houseNumber: h,
      name: houseInfo.name,
      signNumber: signNum,
      signName: signObj.name,
      sanskritSign: signObj.sanskrit,
      trikId: signObj.trikId,
      lord: signObj.lord,
      karaka: houseInfo.karaka,
      theme: houseInfo.theme,
      occupants: [],
      bspRaysReceived: []
    });
  }

  chart.planets.forEach(p => {
    const hNum = getHouseFromSign(p.sign, lagnaSign);
    houses[hNum - 1].occupants.push(p);
  });

  return houses;
}

// Keplerian Geocentric Ephemeris Helpers (Paul Schlyter / Meeus)
function solveKepler(mDeg, e) {
  const M = norm360(mDeg) * DEG2RAD;
  let E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
  for (let i = 0; i < 6; i++) {
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  return E;
}

function helioEcliptic(nDeg, iDeg, wDeg, a, e, mDeg) {
  const E = solveKepler(mDeg, e);
  const xv = a * (Math.cos(E) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv);
  const r = Math.hypot(xv, yv);
  const N = norm360(nDeg) * DEG2RAD;
  const inc = iDeg * DEG2RAD;
  const u = v + norm360(wDeg) * DEG2RAD;
  return {
    x: r * (Math.cos(N) * Math.cos(u) - Math.sin(N) * Math.sin(u) * Math.cos(inc)),
    y: r * (Math.sin(N) * Math.cos(u) + Math.cos(N) * Math.sin(u) * Math.cos(inc)),
    z: r * (Math.sin(u) * Math.sin(inc))
  };
}

function computeTropicalLongitudes(jd) {
  const d = jd - 2451543.5; // Epoch 2000 Jan 0.0 UT
  const wS = 282.9404 + 4.70935e-5 * d;
  const eS = 0.016709 - 1.151e-9 * d;
  const mS = norm360(356.0470 + 0.9856002585 * d);
  const eAnomS = solveKepler(mS, eS);
  const xs = Math.cos(eAnomS) - eS;
  const ys = Math.sqrt(1 - eS * eS) * Math.sin(eAnomS);
  const vS = Math.atan2(ys, xs);
  const rS = Math.hypot(xs, ys);
  const sunLon = norm360(vS * RAD2DEG + wS);

  // Earth heliocentric coordinates
  const xe = -rS * Math.cos(sunLon * DEG2RAD);
  const ye = -rS * Math.sin(sunLon * DEG2RAD);

  // Moon (geocentric + major lunar perturbations)
  const nM = norm360(125.1228 - 0.0529538083 * d);
  const wM = norm360(318.0634 + 0.1643573223 * d);
  const mM = norm360(115.3654 + 13.0649929509 * d);
  const moonPos = helioEcliptic(nM, 5.1454, wM, 60.2666, 0.054900, mM);
  let moonLon = norm360(Math.atan2(moonPos.y, moonPos.x) * RAD2DEG);
  const Ls = norm360(mS + wS);
  const Lm = norm360(nM + wM + mM);
  const D = Lm - Ls;
  const F = Lm - nM;
  moonLon = norm360(
    moonLon
    - 1.274 * Math.sin((mM - 2 * D) * DEG2RAD)
    + 0.658 * Math.sin((2 * D) * DEG2RAD)
    - 0.186 * Math.sin(mS * DEG2RAD)
    - 0.059 * Math.sin((2 * mM - 2 * D) * DEG2RAD)
    - 0.057 * Math.sin((mM - 2 * D + mS) * DEG2RAD)
    + 0.053 * Math.sin((mM + 2 * D) * DEG2RAD)
    + 0.046 * Math.sin((2 * D - mS) * DEG2RAD)
    + 0.041 * Math.sin((mM - mS) * DEG2RAD)
    - 0.035 * Math.sin(D * DEG2RAD)
    - 0.031 * Math.sin((mM + mS) * DEG2RAD)
    - 0.015 * Math.sin((2 * F - 2 * D) * DEG2RAD)
    + 0.011 * Math.sin((mM - 4 * D) * DEG2RAD)
  );

  const orbital = {
    Mercury: [48.3313 + 3.24587e-5 * d, 7.0047 + 5.00e-8 * d, 29.1241 + 1.01444e-5 * d, 0.387098, 0.205635 + 5.59e-10 * d, 168.6562 + 4.0923344368 * d],
    Venus:   [76.6799 + 2.46590e-5 * d, 3.3946 + 2.75e-8 * d, 54.8910 + 1.38374e-5 * d, 0.723330, 0.006773 - 1.302e-9 * d, 48.0052 + 1.6021302244 * d],
    Mars:    [49.5574 + 2.11081e-5 * d, 1.8497 - 1.78e-8 * d, 286.5016 + 2.92961e-5 * d, 1.523688, 0.093405 + 2.516e-9 * d, 18.6021 + 0.5240207766 * d],
    Jupiter: [100.4542 + 2.76854e-5 * d, 1.3030 - 1.557e-7 * d, 273.8777 + 1.64505e-5 * d, 5.20256, 0.048498 + 4.469e-9 * d, 19.8950 + 0.0830853001 * d],
    Saturn:  [113.6634 + 2.38980e-5 * d, 2.4886 - 1.081e-7 * d, 339.3939 + 2.97661e-5 * d, 9.55475, 0.055546 - 9.499e-9 * d, 316.9670 + 0.0334442282 * d]
  };

  const out = { Sun: sunLon, Moon: moonLon };
  Object.keys(orbital).forEach(name => {
    const [N, inc, w, a, e, M] = orbital[name];
    const p = helioEcliptic(N, inc, w, a, e, M);
    out[name] = norm360(Math.atan2(p.y - ye, p.x - xe) * RAD2DEG);
  });

  const T = (jd - 2451545.0) / 36525.0;
  const rahu = norm360(125.04452 - 1934.136261 * T);
  out.Rahu = rahu;
  out.Ketu = norm360(rahu + 180);
  return out;
}

/**
 * Computes an accurate sidereal Kundali from DOB, TOB, POB & Ayanamsha
 */
function calculateBirthChartFromDetails({ name, gender, dob, tob, pob, lat, lon, tz, ayanamsha }) {
  const jd = computeJulianDay(dob, tob, tz);
  const T = (jd - 2451545.0) / 36525.0;
  const ayan = getAyanamshaValueFromJD(ayanamsha, jd);
  const toSidereal = tropDeg => norm360(tropDeg - ayan);

  const tropNow = computeTropicalLongitudes(jd);
  const tropNext = computeTropicalLongitudes(jd + 0.1);

  // Exact GMST (IAU 1982) & Mean Obliquity of Ecliptic
  const gmst = norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000.0);
  const lstRad = norm360(gmst + Number(lon || 0)) * DEG2RAD;
  const latRad = Number(lat || 0) * DEG2RAD;
  const epsDeg = 23.4392911 - (46.8150 * T + 0.00059 * T * T - 0.001813 * T * T * T) / 3600.0;
  const epsRad = epsDeg * DEG2RAD;

  const ascTrop = norm360(Math.atan2(
    Math.cos(lstRad),
    -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad))
  ) * RAD2DEG);
  const lagnaLong = toSidereal(ascTrop);

  const planetOrder = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
  const planets = planetOrder.map(id => {
    const meta = PLANETS.find(p => p.id === id);
    const sidLong = toSidereal(tropNow[id]);
    let retrograde = id === "Rahu" || id === "Ketu";
    if (!retrograde && id !== "Sun" && id !== "Moon") {
      const diff = ((tropNext[id] - tropNow[id] + 540) % 360) - 180;
      retrograde = diff < 0;
    }
    return {
      id,
      name: meta.name,
      symbol: meta.symbol,
      color: meta.color,
      sign: Math.floor(sidLong / 30) + 1,
      degree: sidLong % 30,
      retrograde
    };
  });

  return hydrateChart({
    name: (name || "New Native").trim(),
    gender: gender || "Other",
    dob,
    tob,
    pob: pob || `${Number(lat).toFixed(2)}°, ${Number(lon).toFixed(2)}°`,
    lat: Number(lat) || 0,
    lon: Number(lon) || 0,
    tz: Number(tz) || 0,
    ayanamsha: ayanamsha || "lahiri",
    bio: `Computed Sidereal Chart (${AYANAMSHA_CONFIG[ayanamsha]?.label || "Lahiri"} ${formatDMS(ayan)})`,
    lagna: {
      sign: Math.floor(lagnaLong / 30) + 1,
      degree: lagnaLong % 30
    },
    planets
  });
}

// ==========================================================================
// 2. BSP & BNN RULE EVALUATORS
// ==========================================================================

function evaluateBSPRules(chart) {
  const lagnaSign = chart.lagna.sign;
  const results = [];
  const houseTargetMap = {};
  for (let i = 1; i <= 12; i++) houseTargetMap[i] = [];

  const findPlanet = id => chart.planets.find(p => p.id === id);

  BSP_RULES.forEach(rule => {
    let fired = false;
    const targetHouses = [];
    let sourceHouse = null;
    let notes = "";

    const pObj = findPlanet(rule.planet);
    if (pObj) {
      sourceHouse = getHouseFromSign(pObj.sign, lagnaSign);
      if (rule.targetOffset > 0) {
        const primaryTarget = ((sourceHouse - 1 + (rule.targetOffset - 1)) % 12) + 1;
        targetHouses.push(primaryTarget);
        fired = true;

        if (pObj.retrograde && rule.planet !== "Rahu" && rule.planet !== "Ketu") {
          const retroSource = sourceHouse === 1 ? 12 : sourceHouse - 1;
          const retroTarget = ((retroSource - 1 + (rule.targetOffset - 1)) % 12) + 1;
          if (!targetHouses.includes(retroTarget)) {
            targetHouses.push(retroTarget);
            notes += ` (Extended via Retrograde ℞ from House ${retroSource})`;
          }
        }
      }
    } else if (rule.planet === "Multi" || rule.category === "Convergence") {
      if (rule.id === "BSP-28") {
        const jup = findPlanet("Jupiter");
        const sat = findPlanet("Saturn");
        if (jup && sat) {
          const jupHouse = getHouseFromSign(jup.sign, lagnaSign);
          const satHouse = getHouseFromSign(sat.sign, lagnaSign);
          const jup10th = ((jupHouse - 1 + 9) % 12) + 1;
          const sat3rd = ((satHouse - 1 + 2) % 12) + 1;
          if (jup10th === sat3rd) {
            fired = true;
            targetHouses.push(jup10th);
            notes = `Jupiter's 10th Ray and Saturn's 3rd Ray converge concurrently onto House ${jup10th}!`;
          }
        }
      } else if (rule.id === "BSP-29") {
        const rahu = findPlanet("Rahu");
        const moon = findPlanet("Moon");
        if (rahu && moon) {
          const bb = calculateBhriguBindu(
            getAbsoluteLongitude(rahu.sign, rahu.degree),
            getAbsoluteLongitude(moon.sign, moon.degree),
            lagnaSign
          );
          fired = true;
          targetHouses.push(bb.house);
          notes = `Bhrigu Bindu is stationed in House ${bb.house} (${bb.signName} ${bb.degree.toFixed(1)}°).`;
        }
      } else {
        fired = true;
      }
    }

    if (fired) {
      targetHouses.forEach(th => {
        houseTargetMap[th].push({
          ruleId: rule.id,
          ruleName: rule.name,
          planet: rule.planet,
          sourceHouse,
          targetHouse: th,
          effects: rule.effects
        });
      });
      results.push({ rule, fired: true, sourceHouse, targetHouses, notes });
    }
  });

  return { evaluatedRules: results, houseTargetMap };
}

function evaluateBNNTrines(chart) {
  const active = [];
  const byPlanet = {};
  chart.planets.forEach(p => {
    const trikId = SIGNS[p.sign - 1].trikId;
    byPlanet[p.id] = { planet: p, trikId, signName: SIGNS[p.sign - 1].name };
  });

  BNN_TRINES_KNOWLEDGE.forEach(entry => {
    const [pA, pB] = entry.planets;
    if (byPlanet[pA] && byPlanet[pB] && byPlanet[pA].trikId === byPlanet[pB].trikId) {
      active.push({
        ...entry,
        trikId: byPlanet[pA].trikId,
        element: SIGNS.find(s => s.trikId === byPlanet[pA].trikId)?.element || "Trine",
        signs: [byPlanet[pA].signName, byPlanet[pB].signName]
      });
    }
  });

  return active;
}

// ==========================================================================
// 3. SVG KUNDALI RENDERERS (NORTH & SOUTH INDIAN + BSP / TRINES OVERLAYS)
// ==========================================================================

function renderNorthIndianChart(svg, chart, houseMap, houseTargetMap, selectedHouse, planetRayFilter, overlayMode) {
  svg.innerHTML = "";

  const housePolygons = {
    1: "250,50 375,175 250,300 125,175",
    2: "0,0 250,50 125,175",
    3: "0,0 125,175 0,250",
    4: "0,250 125,175 250,300 125,425",
    5: "0,250 125,425 0,500",
    6: "0,500 125,425 250,450",
    7: "250,450 125,425 250,300 375,425",
    8: "250,450 375,425 500,500",
    9: "500,500 375,425 500,250",
    10: "500,250 375,425 250,300 375,175",
    11: "500,250 375,175 500,0",
    12: "500,0 375,175 250,50"
  };

  const houseCenters = {
    1: { x: 250, y: 195 },
    2: { x: 135, y: 80 },
    3: { x: 55, y: 155 },
    4: { x: 125, y: 300 },
    5: { x: 55, y: 390 },
    6: { x: 135, y: 450 },
    7: { x: 250, y: 380 },
    8: { x: 365, y: 450 },
    9: { x: 445, y: 390 },
    10: { x: 375, y: 300 },
    11: { x: 445, y: 155 },
    12: { x: 365, y: 80 }
  };

  const selectedTrikId = houseMap[selectedHouse - 1]?.trikId;

  const polyGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  for (let h = 1; h <= 12; h++) {
    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    poly.setAttribute("points", housePolygons[h]);
    let cls = "kundali-house-poly";
    if (h === selectedHouse) cls += " selected";

    if (overlayMode === "trines") {
      if (houseMap[h - 1].trikId === selectedTrikId) cls += " trine-highlight";
    } else if (planetRayFilter !== "NONE") {
      const rays = houseTargetMap[h] || [];
      if (rays.length > 0 && (planetRayFilter === "ALL" || rays.some(r => r.planet === planetRayFilter))) {
        if (rays.some(r => r.planet === "Saturn")) cls += " saturn-targeted";
        else if (rays.some(r => r.planet === "Rahu")) cls += " rahu-targeted";
        else if (rays.some(r => r.planet === "Mars")) cls += " mars-targeted";
        else cls += " targeted";
      }
    }

    poly.setAttribute("class", cls);
    poly.addEventListener("click", () => selectHouse(h));
    polyGroup.appendChild(poly);
  }
  svg.appendChild(polyGroup);

  const rayGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  if (overlayMode === "trines") {
    const trineHouses = [1, 2, 3, 4].map(t =>
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(h => houseMap[h - 1].trikId === t)
    );
    const colors = ["#F59E0B", "#10B981", "#818CF8", "#38BDF8"];
    trineHouses.forEach((group, idx) => {
      if (group.length >= 3) {
        const pts = group.map(h => `${houseCenters[h].x},${houseCenters[h].y}`).join(" ");
        const polygon = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
        polygon.setAttribute("points", pts);
        polygon.setAttribute("fill", "none");
        polygon.setAttribute("stroke", colors[idx]);
        polygon.setAttribute("stroke-width", "1.6");
        polygon.setAttribute("opacity", "0.75");
        polygon.setAttribute("class", "trine-ray-line");
        rayGroup.appendChild(polygon);
      }
    });
  } else if (planetRayFilter !== "NONE") {
    chart.planets.forEach(p => {
      if (planetRayFilter !== "ALL" && p.id !== planetRayFilter) return;
      const srcHouse = getHouseFromSign(p.sign, chart.lagna.sign);
      const srcCoord = houseCenters[srcHouse];

      BSP_RULES.filter(r => r.planet === p.id && r.targetOffset > 0).forEach(rule => {
        const tgtHouse = ((srcHouse - 1 + (rule.targetOffset - 1)) % 12) + 1;
        const tgtCoord = houseCenters[tgtHouse];
        const midX = (srcCoord.x + tgtCoord.x) / 2 + (srcCoord.y - tgtCoord.y) * 0.2;
        const midY = (srcCoord.y + tgtCoord.y) / 2 + (tgtCoord.x - srcCoord.x) * 0.2;

        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", `M ${srcCoord.x} ${srcCoord.y} Q ${midX} ${midY} ${tgtCoord.x} ${tgtCoord.y}`);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", p.color || "#F59E0B");
        path.setAttribute("stroke-width", "2.1");
        path.setAttribute("class", "bsp-ray-line");
        rayGroup.appendChild(path);
      });
    });
  }
  svg.appendChild(rayGroup);

  const labelGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  const rahu = chart.planets.find(p => p.id === "Rahu");
  const moon = chart.planets.find(p => p.id === "Moon");
  const bb = rahu && moon
    ? calculateBhriguBindu(getAbsoluteLongitude(rahu.sign, rahu.degree), getAbsoluteLongitude(moon.sign, moon.degree), chart.lagna.sign)
    : null;

  for (let h = 1; h <= 12; h++) {
    const hData = houseMap[h - 1];
    const center = houseCenters[h];

    const hText = document.createElementNS("http://www.w3.org/2000/svg", "text");
    hText.setAttribute("x", center.x);
    hText.setAttribute("y", center.y - 32);
    hText.setAttribute("text-anchor", "middle");
    hText.setAttribute("font-size", "8");
    hText.setAttribute("fill", "#64748B");
    hText.textContent = `H${h}`;
    labelGroup.appendChild(hText);

    const signText = document.createElementNS("http://www.w3.org/2000/svg", "text");
    signText.setAttribute("x", center.x);
    signText.setAttribute("y", center.y - 20);
    signText.setAttribute("text-anchor", "middle");
    signText.setAttribute("class", "rasi-number");
    signText.textContent = `${hData.signNumber} (${hData.signName.slice(0, 3)})`;
    labelGroup.appendChild(signText);

    hData.occupants.forEach((p, idx) => {
      const pText = document.createElementNS("http://www.w3.org/2000/svg", "text");
      pText.setAttribute("x", center.x);
      pText.setAttribute("y", center.y + idx * 14);
      pText.setAttribute("text-anchor", "middle");
      pText.setAttribute("class", "graha-glyph");
      pText.setAttribute("fill", p.color || "#FBBF24");
      pText.textContent = `${p.symbol} ${p.degree.toFixed(0)}°${p.retrograde ? "℞" : ""}`;
      labelGroup.appendChild(pText);
    });

    if (bb && bb.house === h) {
      const bbBadge = document.createElementNS("http://www.w3.org/2000/svg", "text");
      bbBadge.setAttribute("x", center.x);
      bbBadge.setAttribute("y", center.y + hData.occupants.length * 14 + 12);
      bbBadge.setAttribute("text-anchor", "middle");
      bbBadge.setAttribute("font-size", "9");
      bbBadge.setAttribute("font-weight", "bold");
      bbBadge.setAttribute("fill", "#10B981");
      bbBadge.textContent = "★ BB";
      labelGroup.appendChild(bbBadge);
    }
  }
  svg.appendChild(labelGroup);
}

function renderSouthIndianChart(svg, chart, houseMap, houseTargetMap, selectedHouse, planetRayFilter, overlayMode) {
  svg.innerHTML = "";
  const signCoordinates = {
    12: { col: 0, row: 0 }, 1: { col: 1, row: 0 }, 2: { col: 2, row: 0 }, 3: { col: 3, row: 0 },
    4: { col: 3, row: 1 }, 5: { col: 3, row: 2 }, 6: { col: 3, row: 3 }, 7: { col: 2, row: 3 },
    8: { col: 1, row: 3 }, 9: { col: 0, row: 3 }, 10: { col: 0, row: 2 }, 11: { col: 0, row: 1 }
  };
  const cellSize = 125;
  const gridGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  const selectedTrikId = houseMap[selectedHouse - 1]?.trikId;

  const centerRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  centerRect.setAttribute("x", cellSize);
  centerRect.setAttribute("y", cellSize);
  centerRect.setAttribute("width", cellSize * 2);
  centerRect.setAttribute("height", cellSize * 2);
  centerRect.setAttribute("fill", "#090D17");
  centerRect.setAttribute("stroke", "#334155");
  gridGroup.appendChild(centerRect);

  [
    { y: 215, text: chart.name || "Vedic Chart", fill: "#F59E0B", size: "14", bold: true },
    { y: 238, text: `Lagna: ${SIGNS[chart.lagna.sign - 1].name} ${chart.lagna.degree.toFixed(1)}°`, fill: "#94A3B8", size: "11" },
    { y: 260, text: "Created by Raghav B Joshi", fill: "#FBBF24", size: "10" },
    { y: 280, text: overlayMode === "trines" ? "BNN 1-5-9 Trine Grid" : "South Indian Planetary Grid", fill: "#38BDF8", size: "9.5" }
  ].forEach(line => {
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("x", 250);
    t.setAttribute("y", line.y);
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("fill", line.fill);
    t.setAttribute("font-size", line.size);
    if (line.bold) t.setAttribute("font-family", "Cinzel");
    t.textContent = line.text;
    gridGroup.appendChild(t);
  });

  for (let s = 1; s <= 12; s++) {
    const coord = signCoordinates[s];
    const x = coord.col * cellSize;
    const y = coord.row * cellSize;
    const houseNum = getHouseFromSign(s, chart.lagna.sign);
    const hData = houseMap[houseNum - 1];

    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", x);
    rect.setAttribute("y", y);
    rect.setAttribute("width", cellSize);
    rect.setAttribute("height", cellSize);

    let cls = "south-grid-box";
    if (houseNum === selectedHouse) cls += " selected";
    if (overlayMode === "trines" && hData.trikId === selectedTrikId) cls += " trine-highlight";
    else if (planetRayFilter !== "NONE" && (houseTargetMap[houseNum] || []).length > 0) cls += " targeted";

    rect.setAttribute("class", cls);
    rect.addEventListener("click", () => selectHouse(houseNum));
    gridGroup.appendChild(rect);

    const sName = document.createElementNS("http://www.w3.org/2000/svg", "text");
    sName.setAttribute("x", x + 8);
    sName.setAttribute("y", y + 18);
    sName.setAttribute("fill", "#94A3B8");
    sName.setAttribute("font-size", "10");
    sName.textContent = `${SIGNS[s - 1].name.slice(0, 3)} [H${houseNum}]`;
    gridGroup.appendChild(sName);

    if (s === chart.lagna.sign) {
      const asc = document.createElementNS("http://www.w3.org/2000/svg", "text");
      asc.setAttribute("x", x + cellSize - 8);
      asc.setAttribute("y", y + 18);
      asc.setAttribute("text-anchor", "end");
      asc.setAttribute("fill", "#F59E0B");
      asc.setAttribute("font-size", "10");
      asc.setAttribute("font-weight", "bold");
      asc.textContent = "ASC";
      gridGroup.appendChild(asc);
    }

    hData.occupants.forEach((p, idx) => {
      const pText = document.createElementNS("http://www.w3.org/2000/svg", "text");
      pText.setAttribute("x", x + 12);
      pText.setAttribute("y", y + 38 + idx * 16);
      pText.setAttribute("fill", p.color || "#FBBF24");
      pText.setAttribute("font-family", "Cinzel");
      pText.setAttribute("font-size", "11");
      pText.setAttribute("font-weight", "bold");
      pText.textContent = `${p.symbol} ${p.degree.toFixed(0)}°${p.retrograde ? " ℞" : ""}`;
      gridGroup.appendChild(pText);
    });
  }

  svg.appendChild(gridGroup);
}

function renderChart() {
  const svg = $("kundali-svg");
  if (!svg) return;

  const houseMap = buildHouseMap(AppState.currentChart);
  const evaluation = evaluateBSPRules(AppState.currentChart);
  AppState.evaluatedRules = evaluation.evaluatedRules;

  if (AppState.chartView === "north") {
    renderNorthIndianChart(svg, AppState.currentChart, houseMap, evaluation.houseTargetMap, AppState.selectedHouse, AppState.selectedPlanetRay, AppState.overlayMode);
  } else {
    renderSouthIndianChart(svg, AppState.currentChart, houseMap, evaluation.houseTargetMap, AppState.selectedHouse, AppState.selectedPlanetRay, AppState.overlayMode);
  }

  updateInspectorCard(AppState.selectedHouse, houseMap, evaluation.houseTargetMap);
  updateMetricsBar();
  renderPlanetQuickBar();
}

// ==========================================================================
// 4. INSPECTOR, METRICS & BIRTH SUMMARY STRIP
// ==========================================================================

function updateInspectorCard(houseNum, houseMap, houseTargetMap) {
  const hData = houseMap[houseNum - 1];
  if (!hData) return;

  setText("inspector-house-title", `House ${houseNum} (${hData.name})`);
  setText("inspector-sign-badge", `${hData.signName} (${hData.sanskritSign}) • Sign ${hData.signNumber}`);
  setText("inspector-house-lord", hData.lord);
  setText("inspector-house-karaka", hData.karaka);

  const occContainer = $("inspector-occupants");
  if (occContainer) {
    occContainer.innerHTML = "";
    if (hData.occupants.length === 0) {
      occContainer.innerHTML = `<span class="text-slate-500 italic">No direct occupants</span>`;
    } else {
      hData.occupants.forEach(p => {
        const pill = document.createElement("span");
        pill.className = "px-2 py-0.5 rounded text-xs font-semibold border";
        pill.style.color = p.color;
        pill.style.borderColor = `${p.color}55`;
        pill.style.backgroundColor = `${p.color}15`;
        pill.textContent = `${p.name} ${p.degree.toFixed(1)}° ${p.retrograde ? "(℞)" : ""}`;
        occContainer.appendChild(pill);
      });
    }
  }

  const rays = houseTargetMap[houseNum] || [];
  setText("inspector-rules-count-badge", `${rays.length} Rules`);
  setHTML("inspector-bsp-list", rays.length === 0
    ? `<p class="text-slate-500 italic text-[11px]">No direct BSP ray targeting this bhava.</p>`
    : rays.map(r => `
      <div class="p-2 rounded bg-slate-950/70 border border-slate-800 space-y-1">
        <div class="flex items-center justify-between text-amber-300 font-semibold">
          <span>${r.ruleName}</span>
          <span class="text-[10px] text-slate-400">H${r.sourceHouse} (${r.planet})</span>
        </div>
        <p class="text-[10px] text-slate-300 leading-tight">${r.effects}</p>
      </div>
    `).join(""));

  setText("inspector-house-synthesis", rays.length > 0
    ? `House ${houseNum} receives BSP stimulation from ${[...new Set(rays.map(r => r.planet))].join(", ")}, amplifying ${hData.theme}.`
    : `House ${houseNum} operates primarily through natal lordship and deliberate effort in ${hData.theme}.`);
}

function selectHouse(h) {
  AppState.selectedHouse = h;
  renderChart();
}

function updateMetricsBar() {
  const chart = AppState.currentChart;
  const lagnaObj = SIGNS[chart.lagna.sign - 1];
  const moon = chart.planets.find(p => p.id === "Moon");
  const rahu = chart.planets.find(p => p.id === "Rahu");
  const ul = calculateUpapadaLagna(chart);
  const ayanKey = chart.ayanamsha || "lahiri";
  const ayanVal = getAyanamshaValue(ayanKey, chart.dob, chart.tob, chart.tz);
  const ayanLabel = `${AYANAMSHA_CONFIG[ayanKey]?.label || "Lahiri"} ${formatDMS(ayanVal)}`;

  setText("metric-native-name", chart.name || "Custom");
  setText("metric-lagna", `${lagnaObj.name} ${formatDegMin(chart.lagna.degree)}`);
  if (moon) setText("metric-moon", `${SIGNS[moon.sign - 1].name} ${formatDegMin(moon.degree)}`);
  setText("metric-ayanamsha-val", ayanLabel);
  setText("metric-ul", `${ul.signName} (H${ul.house})`);

  setText("ul-summary-coords", `${ul.signName} (H${ul.house})`);
  setText("ul-sustenance-tag", `2nd from UL: ${ul.secondFromUlName} (H${ul.secondFromUlHouse})`);
  setText("ul-lord-tag", `Lord: ${ul.lord}`);

  if (rahu && moon) {
    const bb = calculateBhriguBindu(
      getAbsoluteLongitude(rahu.sign, rahu.degree),
      getAbsoluteLongitude(moon.sign, moon.degree),
      chart.lagna.sign
    );
    setText("metric-bb", `${bb.signName} ${bb.degree.toFixed(0)}° (H${bb.house})`);
    setText("bb-summary-coords", `${bb.signName} ${bb.degree.toFixed(0)}°`);
    setText("bb-house-tag", `Active in House ${bb.house}`);
    setText("bb-nakshatra-tag", `${bb.nakshatra} P${bb.pada}`);
  }

  setText("strip-profile-name", chart.name || "Custom");
  setText("strip-profile-dob", chart.dob || "—");
  setText("strip-profile-tob", chart.tob || "—");
  setText("strip-profile-pob", chart.pob || "Custom Coordinates");
  setText("strip-profile-ayanamsha", `${AYANAMSHA_CONFIG[ayanKey]?.label || "Lahiri"} (${formatDMS(ayanVal)})`);

  const headerAyan = $("header-ayanamsha-select");
  if (headerAyan && headerAyan.value !== ayanKey) headerAyan.value = ayanKey;
}

function renderPlanetQuickBar() {
  const container = $("planet-quick-bar");
  if (!container) return;
  container.innerHTML = "";

  const allBtn = document.createElement("button");
  allBtn.className = `planet-pill-btn px-2.5 py-1 rounded-lg text-xs font-medium border ${
    AppState.selectedPlanetRay === "ALL"
      ? "bg-amber-500/30 text-amber-200 border-amber-500/60"
      : "bg-slate-900 text-slate-400 border-slate-800"
  }`;
  allBtn.textContent = "All Rays";
  allBtn.addEventListener("click", () => {
    AppState.selectedPlanetRay = "ALL";
    const sel = $("select-planet-ray");
    if (sel) sel.value = "ALL";
    renderChart();
  });
  container.appendChild(allBtn);

  AppState.currentChart.planets.forEach(p => {
    const btn = document.createElement("button");
    const isActive = AppState.selectedPlanetRay === p.id;
    btn.className = `planet-pill-btn px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1.5 ${
      isActive ? "active-planet" : "bg-slate-900 text-slate-300 border-slate-800"
    }`;
    btn.style.color = p.color;
    btn.style.borderColor = isActive ? p.color : "#1E293B";
    btn.innerHTML = `<span>${p.symbol}</span> <span class="text-[10px] text-slate-400">${p.name}</span>`;
    btn.addEventListener("click", () => {
      AppState.selectedPlanetRay = p.id;
      const sel = $("select-planet-ray");
      if (sel) sel.value = p.id;
      renderChart();
    });
    container.appendChild(btn);
  });
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 border border-amber-500/50 text-amber-200 text-xs font-semibold shadow-2xl";
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// ==========================================================================
// 5. MARRIAGE & CAREER GUIDANCE ENGINE
// ==========================================================================

function analyzeMarriageAndCareer(chart) {
  const lagnaSign = chart.lagna.sign;
  const houseMap = buildHouseMap(chart);
  const evaluation = evaluateBSPRules(chart);
  const ul = calculateUpapadaLagna(chart);

  const getPlanet = id => chart.planets.find(p => p.id === id);
  const getHouseOf = id => {
    const p = getPlanet(id);
    return p ? getHouseFromSign(p.sign, lagnaSign) : null;
  };

  let jobScore = 40;
  let bizScore = 40;
  const h3 = houseMap[2], h6 = houseMap[5], h7 = houseMap[6];

  const saturnHouse = getHouseOf("Saturn");
  const mercuryHouse = getHouseOf("Mercury");
  const sunHouse = getHouseOf("Sun");
  const rahuHouse = getHouseOf("Rahu");
  const marsHouse = getHouseOf("Mars");
  const jupHouse = getHouseOf("Jupiter");
  const venus = getPlanet("Venus");
  const venusHouse = getHouseOf("Venus");
  const ketuHouse = getHouseOf("Ketu");

  if (saturnHouse === 6 || saturnHouse === 10) jobScore += 18;
  if (h6.occupants.length > 0) jobScore += 12;
  if (sunHouse === 10 || sunHouse === 6) jobScore += 15;
  if (h6.lord === "Saturn" || h6.lord === "Mars") jobScore += 8;

  if (h7.occupants.length > 0) bizScore += 16;
  if ([1, 4, 7, 10].includes(mercuryHouse)) bizScore += 16;
  if (rahuHouse && [3, 7, 10, 11].includes(rahuHouse)) bizScore += 18;
  if (marsHouse === 3 || marsHouse === 10) bizScore += 14;
  if (jupHouse === 11 || jupHouse === 4) bizScore += 12;
  if (h3.occupants.length > 0) bizScore += 10;

  jobScore += (evaluation.houseTargetMap[6] || []).length * 6;
  bizScore += (evaluation.houseTargetMap[7] || []).length * 8;

  const total = jobScore + bizScore;
  const jobPercent = Math.round((jobScore / total) * 100);
  const bizPercent = 100 - jobPercent;

  let careerVerdict = "HYBRID STRATEGY: SERVICE FIRST, BUSINESS POST-AGE 32";
  let careerIcon = "⚖️";
  let careerAdvice = "<strong>Guidance:</strong> Build capital and domain mastery in structured work before pivoting into independent ownership.";

  if (bizPercent >= 62) {
    careerVerdict = "INDEPENDENT BUSINESS / ENTREPRENEURSHIP";
    careerIcon = "🚀";
    careerAdvice = "<strong>Guidance:</strong> Favor proprietary enterprise, client ownership, or scalable ventures over rigid hierarchy.";
  } else if (jobPercent >= 62) {
    careerVerdict = "STRUCTURED CORPORATE / EXECUTIVE JOB";
    careerIcon = "🏛️";
    careerAdvice = "<strong>Guidance:</strong> Institutional leadership or specialized service yields stronger compounding than high-leverage solo risk.";
  }

  const industries = [];
  if ([3, 4, 6, 10, 11].includes(mercuryHouse)) industries.push("Software, AI, Media & Commerce");
  if ([3, 6, 10, 11].includes(saturnHouse)) industries.push("Manufacturing, Logistics & Operations");
  if ([1, 5, 6, 10].includes(sunHouse)) industries.push("Governance, Policy & Executive Leadership");
  if ([1, 4, 8, 10].includes(marsHouse)) industries.push("Real Estate, Hardware & Engineering");
  if (industries.length === 0) industries.push("Advisory, Consulting & Specialized Services");

  const partnershipGuidance = h7.occupants.some(p => ["Saturn", "Ketu", "Mars"].includes(p.id))
    ? "Prefer written equity agreements or solo control; avoid informal verbal partnerships."
    : "Partnerships can amplify reach when roles and capital boundaries are explicit.";

  let marriageHarmony = 78;
  if (venusHouse === 6) marriageHarmony -= 8;
  if (h7.occupants.some(p => ["Jupiter", "Venus"].includes(p.id))) marriageHarmony += 12;
  if (h7.occupants.some(p => ["Rahu", "Ketu"].includes(p.id))) marriageHarmony -= 6;
  marriageHarmony = Math.max(50, Math.min(95, marriageHarmony));

  const isManglik = [1, 4, 7, 8, 12].includes(marsHouse);
  const venusKetuNote = (venusHouse && ketuHouse && Math.abs(venusHouse - ketuHouse) % 4 === 0)
    ? "Venus-Ketu trinal/conjunct axis detected: expectations around romance mature into deeper spiritual companionship."
    : "Venus and Ketu operate on separate tracks; mutual respect anchors long-term intimacy.";

  return {
    jobPercent,
    bizPercent,
    careerVerdict,
    careerIcon,
    careerSummary: `6th (${h6.signName}) and 7th (${h7.signName}) dynamics weighed with BSP rays.`,
    careerAdvice,
    industries,
    partnershipGuidance,
    h6Summary: `${h6.signName} (${h6.lord})`,
    h7Summary: `${h7.signName} (${h7.lord})`,
    marriageHarmony,
    isManglik,
    manglikNote: isManglik ? "Mars in kendra/dusthana; prioritize calm communication." : "No major Kuja stress.",
    spousalDescription: `${h7.signName} 7th house favors a partner who balances independence with shared values.`,
    marriageWindow: saturnHouse === 7 ? "Ages 28 - 32 (Mature Union)" : "Ages 25 - 29 (Primary Window)",
    h7Sign: `${h7.signName} (${h7.lord})`,
    venusStatus: venus ? `${SIGNS[venus.sign - 1].name} ${venus.degree.toFixed(1)}°` : "N/A",
    ulNote: `2nd from UL (${ul.secondFromUlName}, H${ul.secondFromUlHouse}) governs marital sustenance.`,
    venusKetuNote
  };
}

function renderMarriageCareerTab() {
  const data = analyzeMarriageAndCareer(AppState.currentChart);

  setText("career-verdict-icon", data.careerIcon);
  setText("career-verdict-text", data.careerVerdict);
  setText("career-verdict-explanation", data.careerSummary);
  setText("career-h6-summary", data.h6Summary);
  setText("career-h7-summary", data.h7Summary);

  const jobBar = $("meter-job-bar");
  const bizBar = $("meter-biz-bar");
  if (jobBar) jobBar.style.width = `${data.jobPercent}%`;
  if (bizBar) bizBar.style.width = `${data.bizPercent}%`;
  setText("meter-job-percent", `${data.jobPercent}%`);
  setText("meter-biz-percent", `${data.bizPercent}%`);
  setHTML("career-recommendation-box", data.careerAdvice);

  setHTML("guidance-job-points", `<p>Fit: <strong>${data.jobPercent}%</strong>. Suits institutional authority and predictable cashflow.</p>`);
  setHTML("guidance-biz-points", `<p>Fit: <strong>${data.bizPercent}%</strong>. Favors autonomy, IP, and direct client ownership.</p>`);
  setHTML("guidance-industry-points", `<ul class="list-disc list-inside space-y-1">${data.industries.map(i => `<li>${i}</li>`).join("")}</ul>`);
  setHTML("guidance-partnership-points", `<p>${data.partnershipGuidance}</p>`);

  const milestones = [
    { age: 28, planet: "Mars", theme: "First major independent leap or leadership test" },
    { age: 32, planet: "Jupiter / Mercury", theme: "Commercial expansion & advisory leverage" },
    { age: 36, planet: "Saturn", theme: "Karmic consolidation & authority maturity" },
    { age: 42, planet: "Saturn / Rahu", theme: "Second career elevation & scale" }
  ];
  setHTML("career-milestone-rows", milestones.map(m => `
    <div class="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
      <div class="flex items-center gap-2.5">
        <span class="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center font-cinzel font-bold text-xs">${m.age}</span>
        <div>
          <span class="font-bold text-slate-200">${m.planet}</span>
          <p class="text-[11px] text-slate-400">${m.theme}</p>
        </div>
      </div>
    </div>
  `).join(""));

  setHTML("career-remedies-list", `
    <div class="p-2 rounded bg-slate-900/60 border border-slate-800"><strong class="text-amber-300">Surya Arghya:</strong> Daily morning discipline for 10th-house clarity.</div>
    <div class="p-2 rounded bg-slate-900/60 border border-slate-800"><strong class="text-emerald-300">Mercury Ethics:</strong> Honor written terms and educational patronage.</div>
    <div class="p-2 rounded bg-slate-900/60 border border-slate-800"><strong class="text-indigo-300">Saturn Fairness:</strong> Pay staff and vendors on time.</div>
  `);

  setText("marriage-harmony-badge", `${data.marriageHarmony}% Marital Resonance`);
  setText("marriage-h7-sign", data.h7Sign);
  setText("marriage-venus-status", data.venusStatus);
  setText("spousal-nature-text", data.spousalDescription);
  setText("marriage-timing-window", data.marriageWindow);
  setText("marriage-manglik-status", data.isManglik ? "Kuja Factor Present" : "Mild / Non-Afflicting");
  setText("marriage-manglik-note", data.manglikNote);

  setText("nadi-marriage-ul-text", data.ulNote);
  setText("nadi-marriage-venus-text", data.venusKetuNote);
  setText("bsp-marriage-bb-text", "Major Jupiter/Saturn transits over Bhrigu Bindu often coincide with commitment milestones.");

  setHTML("marriage-remedies-list", `
    <div class="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">Practice unhurried listening during high-stress transits.</div>
    <div class="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">Keep shared finances transparent with clear monthly reviews.</div>
  `);

  applyMarriageCareerSubView(AppState.marriageCareerSubView);
}

function applyMarriageCareerSubView(mode) {
  AppState.marriageCareerSubView = mode;
  const careerSec = $("section-career-guidance");
  const marriageSec = $("section-marriage-guidance");
  document.querySelectorAll(".subpill-btn").forEach(b => b.classList.remove("active"));

  if (mode === "career") {
    $("subpill-career")?.classList.add("active");
    careerSec?.classList.remove("hidden");
    marriageSec?.classList.add("hidden");
  } else if (mode === "marriage") {
    $("subpill-marriage")?.classList.add("active");
    careerSec?.classList.add("hidden");
    marriageSec?.classList.remove("hidden");
  } else {
    $("subpill-both")?.classList.add("active");
    careerSec?.classList.remove("hidden");
    marriageSec?.classList.remove("hidden");
  }
}

// ==========================================================================
// 6. BNN NADI & TRINES DECODER TAB
// ==========================================================================

function renderNadiDecoderTab() {
  const chart = AppState.currentChart;
  const activeTrines = evaluateBNNTrines(chart);

  setText("trines-active-count", `${activeTrines.length} Active Yogas`);
  setHTML("nadi-trines-grid", activeTrines.length === 0
    ? `<div class="col-span-full text-slate-400 italic">No codified 1-5-9 pair trines active in this chart.</div>`
    : activeTrines.map(t => `
      <div class="p-4 rounded-xl bg-slate-900/80 border border-indigo-500/30 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-cinzel font-bold text-amber-300">${t.planets.join(" + ")}</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">${t.element}</span>
        </div>
        <h4 class="font-bold text-slate-100">${t.title}</h4>
        <p class="text-slate-300 leading-relaxed">${t.manifestation}</p>
        <p class="text-[11px] text-emerald-300 border-t border-slate-800 pt-2"><strong>Remedy:</strong> ${t.remedy}</p>
      </div>
    `).join(""));

  setHTML("nadi-flow-matrix", chart.planets.map(p => {
    const secondSign = SIGNS[p.sign % 12];
    const twelfthSign = SIGNS[(p.sign + 10) % 12];
    return `
      <div class="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
        <div class="flex items-center justify-between">
          <span class="font-bold" style="color:${p.color}">${p.name} (${SIGNS[p.sign - 1].name})</span>
          <span class="text-[10px] text-slate-400">${p.degree.toFixed(1)}°</span>
        </div>
        <div class="text-[11px] text-emerald-300">2nd (Feeds): ${secondSign.name} (${secondSign.lord})</div>
        <div class="text-[11px] text-rose-300">12th (Drains/Past): ${twelfthSign.name} (${twelfthSign.lord})</div>
      </div>
    `;
  }).join(""));

  setHTML("nadi-rinas-grid", NADI_RINAS.map(r => `
    <div class="p-4 rounded-xl bg-slate-900/80 border border-rose-500/25 space-y-2">
      <h4 class="font-cinzel font-bold text-rose-300">${r.name}</h4>
      <p class="text-[11px] text-slate-400"><strong>Trigger:</strong> ${r.triggerCondition}</p>
      <p class="text-slate-300 leading-relaxed">${r.insight}</p>
      <p class="text-[11px] text-amber-200 border-t border-slate-800 pt-2"><strong>Practical Remedy:</strong> ${r.practicalRemedy}</p>
    </div>
  `).join(""));

  renderNadiProgressionWheel();
}

function renderNadiProgressionWheel() {
  const ageInput = $("nadi-progression-age");
  const container = $("nadi-progression-result");
  if (!ageInput || !container) return;

  const age = Math.max(1, Number(ageInput.value) || 36);
  const houseMap = buildHouseMap(AppState.currentChart);
  const activeHouse = houseMap[(age - 1) % 12];

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="font-cinzel font-bold text-emerald-300">Age ${age} → 12-Year Wheel House ${activeHouse.houseNumber} (${activeHouse.name})</span>
      <span class="text-slate-400">Sign: ${activeHouse.signName} • Lord: ${activeHouse.lord}</span>
    </div>
    <p class="text-slate-300">Focuses attention on ${activeHouse.theme}. Occupants: ${activeHouse.occupants.map(o => o.name).join(", ") || "None"}.</p>
  `;
}

// ==========================================================================
// 7. PREDICTIONS, TIMELINE, RULES, EDITOR & PRINT REPORT
// ==========================================================================

function renderPredictionsTab() {
  const chart = AppState.currentChart;
  const houseMap = buildHouseMap(chart);
  const evaluation = evaluateBSPRules(chart);

  const alertBox = $("convergence-alert-box");
  const doubleTransitRule = evaluation.evaluatedRules.find(r => r.rule.id === "BSP-28" && r.fired);
  if (alertBox) {
    if (doubleTransitRule) {
      alertBox.classList.remove("hidden");
      alertBox.innerHTML = `<div class="font-cinzel font-bold text-amber-300 text-sm">Sacred BSP Double Confluence Active</div><p class="text-xs text-slate-200">${doubleTransitRule.notes}</p>`;
    } else {
      alertBox.classList.add("hidden");
    }
  }

  const grid = $("houses-matrix-grid");
  if (grid) {
    grid.innerHTML = houseMap.map(h => {
      const rays = evaluation.houseTargetMap[h.houseNumber] || [];
      return `
        <div data-jump-house="${h.houseNumber}" class="bg-vedic-card rounded-xl border border-vedic-border p-4 hover:border-amber-500/40 transition cursor-pointer space-y-2">
          <div class="flex items-center justify-between">
            <span class="font-cinzel font-bold text-slate-200 text-xs">H${h.houseNumber} • ${h.name}</span>
            <span class="text-[10px] text-slate-400">${h.signName}</span>
          </div>
          <p class="text-[11px] text-slate-400 line-clamp-1">${h.theme}</p>
          <div class="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[10px]">
            <span class="text-amber-300">${h.occupants.map(o => o.symbol).join(" ") || "Empty"}</span>
            <span class="${rays.length ? "text-amber-400 font-semibold" : "text-slate-500"}">${rays.length} BSP Rays</span>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-jump-house]").forEach(el => {
      el.addEventListener("click", () => {
        selectHouse(Number(el.getAttribute("data-jump-house")));
        switchTab("chart");
      });
    });
  }

  setHTML("planetary-vector-list", chart.planets.map(p => {
    const srcHouse = getHouseFromSign(p.sign, chart.lagna.sign);
    const rules = evaluation.evaluatedRules.filter(r => r.rule.planet === p.id && r.fired);
    return `
      <div class="bg-slate-900/70 rounded-xl border border-slate-800 p-3.5 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-bold font-cinzel text-slate-200">${p.name} in H${srcHouse} (${SIGNS[p.sign - 1].name})</span>
          <span class="text-[10px] font-mono text-amber-300">${p.degree.toFixed(1)}° ${p.retrograde ? "℞" : ""}</span>
        </div>
        ${rules.map(r => `<div class="text-[11px] text-slate-300">• <strong>${r.rule.name}</strong> → H${r.targetHouses.join(", H")}</div>`).join("")}
      </div>
    `;
  }).join(""));
}

function renderTimelineTab() {
  const age = AppState.selectedAge;
  setText("timeline-current-age-label", `Age ${age}`);
  const slider = $("timeline-age-slider");
  if (slider) slider.value = age;

  const matchingRules = BSP_RULES.filter(r => r.triggerAges && r.triggerAges.includes(age));
  setHTML("focused-age-card", `
    <div class="border-b border-slate-800 pb-3 flex items-center justify-between">
      <h3 class="font-cinzel text-xl font-bold text-slate-100">Milestone Assessment: Year ${age}</h3>
      <span class="text-xs text-amber-300">${matchingRules.length} Trigger Rules</span>
    </div>
    ${matchingRules.length ? matchingRules.map(r => `
      <div class="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800 space-y-1 text-xs">
        <div class="font-bold text-amber-300">${r.name} (${r.planet})</div>
        <p class="text-slate-300">${r.deepExplanation}</p>
        <p class="text-emerald-300"><strong>Effect:</strong> ${r.effects}</p>
        <p class="text-amber-200"><strong>Remedy:</strong> ${r.remedies}</p>
      </div>
    `).join("") : `<p class="text-xs text-slate-300">Consolidation year; follow current Dasha and major transit activations.</p>`}
  `);

  const milestoneAges = [16, 18, 21, 22, 24, 25, 27, 28, 32, 34, 36, 40, 42, 45, 48, 54, 60, 72];
  const fullList = $("timeline-full-list");
  if (!fullList) return;
  fullList.innerHTML = "";
  milestoneAges.forEach(mAge => {
    const rulesAtAge = BSP_RULES.filter(r => r.triggerAges && r.triggerAges.includes(mAge));
    const row = document.createElement("div");
    row.className = `p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
      mAge === age ? "bg-amber-500/15 border-amber-500/60" : "bg-vedic-card border-slate-800 hover:border-slate-700"
    }`;
    row.addEventListener("click", () => {
      AppState.selectedAge = mAge;
      renderTimelineTab();
    });
    row.innerHTML = `
      <div class="flex items-center gap-3">
        <span class="w-9 h-9 rounded-lg bg-slate-800 text-amber-300 flex items-center justify-center font-cinzel font-bold text-xs">${mAge}</span>
        <div>
          <div class="text-xs font-bold text-slate-100">Age ${mAge}</div>
          <div class="text-[11px] text-slate-400">${rulesAtAge.map(r => r.name).join(" • ")}</div>
        </div>
      </div>
      <span class="text-xs text-slate-400">Inspect</span>
    `;
    fullList.appendChild(row);
  });
}

function renderRuleExplorer() {
  const container = $("rules-library-grid");
  if (!container) return;
  const filter = AppState.filterRulePlanet || "ALL";
  const search = (AppState.searchRuleQuery || "").toLowerCase();

  const filtered = BSP_RULES.filter(r => {
    const matchesFilter = filter === "ALL" || r.planet === filter || (filter === "Convergence" && (r.category === "Convergence" || r.planet === "Multi"));
    const matchesSearch = !search || r.name.toLowerCase().includes(search) || r.summary.toLowerCase().includes(search) || r.planet.toLowerCase().includes(search);
    return matchesFilter && matchesSearch;
  });

  container.innerHTML = filtered.length === 0
    ? `<div class="col-span-2 text-center py-12 text-slate-500 text-sm">No rules match your search criteria.</div>`
    : filtered.map(rule => {
      const activeEval = AppState.evaluatedRules.find(er => er.rule.id === rule.id && er.fired);
      return `
        <div class="bg-vedic-card rounded-2xl border border-vedic-border p-5 shadow-lg space-y-3 flex flex-col justify-between">
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[10px] font-bold uppercase text-amber-400 font-cinzel">Rule ${rule.ruleNumber} • ${rule.category}</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-semibold ${activeEval ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-800 text-slate-400"}">
                ${activeEval ? `Active (H${activeEval.targetHouses.join(", H")})` : "Standby"}
              </span>
            </div>
            <h3 class="font-cinzel text-sm font-bold text-slate-100">${rule.name}</h3>
            <p class="text-[11px] text-amber-200/80 italic">${rule.sanskrit}</p>
            <p class="text-xs text-slate-300">${rule.deepExplanation}</p>
          </div>
          <div class="pt-3 border-t border-slate-800/80 text-xs text-slate-300">
            <strong>Effect:</strong> ${rule.effects}
          </div>
        </div>
      `;
    }).join("");
}

function renderChartEditor() {
  const chart = AppState.currentChart;
  if ($("input-native-name")) $("input-native-name").value = chart.name || "";
  if ($("input-lagna-degree")) $("input-lagna-degree").value = chart.lagna.degree.toFixed(2);

  const lagnaSelect = $("input-lagna-sign");
  if (lagnaSelect) {
    lagnaSelect.innerHTML = SIGNS.map(s => `<option value="${s.id}" ${s.id === chart.lagna.sign ? "selected" : ""}>${s.id}. ${s.name} (${s.sanskrit})</option>`).join("");
  }

  const tbody = $("planetary-input-rows");
  if (tbody) {
    tbody.innerHTML = chart.planets.map(p => {
      const hNum = getHouseFromSign(p.sign, chart.lagna.sign);
      return `
        <tr class="hover:bg-slate-800/30">
          <td class="p-3 font-semibold text-slate-200">${p.name} (${p.symbol})</td>
          <td class="p-3">
            <select data-planet="${p.id}" class="planet-sign-input bg-slate-900 border border-slate-700 text-xs rounded px-2 py-1 text-amber-300">
              ${SIGNS.map(s => `<option value="${s.id}" ${s.id === p.sign ? "selected" : ""}>${s.id}. ${s.name}</option>`).join("")}
            </select>
          </td>
          <td class="p-3"><input type="number" data-planet="${p.id}" min="0" max="29.99" step="0.01" value="${p.degree.toFixed(2)}" class="planet-deg-input w-24 bg-slate-900 border border-slate-700 text-xs rounded px-2 py-1 text-slate-200"></td>
          <td class="p-3"><input type="checkbox" data-planet="${p.id}" ${p.retrograde ? "checked" : ""} ${["Sun", "Moon"].includes(p.id) ? "disabled" : ""} class="planet-retro-input"></td>
          <td class="p-3 font-bold text-indigo-300">House ${hNum}</td>
        </tr>
      `;
    }).join("");
  }

  renderSavedChartsList();
}

function persistSavedChart(chartObj) {
  try {
    const raw = localStorage.getItem("bsp_saved_charts");
    const existing = raw ? JSON.parse(raw) : [];
    const saved = existing.filter(c => c.name !== chartObj.name);
    saved.unshift(chartObj);
    localStorage.setItem("bsp_saved_charts", JSON.stringify(saved.slice(0, 30)));
    AppState.savedCharts = saved.slice(0, 30);
  } catch (e) {
    console.warn("Could not save chart to localStorage:", e);
  }
}

function renderSavedChartsList() {
  const container = $("saved-charts-list");
  if (!container) return;
  try {
    const raw = localStorage.getItem("bsp_saved_charts");
    AppState.savedCharts = raw ? JSON.parse(raw) : [];
  } catch {
    AppState.savedCharts = [];
  }

  container.innerHTML = AppState.savedCharts.length === 0
    ? `<span class="text-slate-500 italic">No saved charts yet.</span>`
    : AppState.savedCharts.map((sc, i) => `<button data-saved-idx="${i}" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-300 border border-slate-700">${sc.name}</button>`).join("");

  container.querySelectorAll("[data-saved-idx]").forEach(btn => {
    btn.addEventListener("click", () => {
      AppState.currentChart = hydrateChart(AppState.savedCharts[Number(btn.getAttribute("data-saved-idx"))]);
      renderChart();
      renderChartEditor();
      showToast(`Loaded "${AppState.currentChart.name}"`);
    });
  });
}

function saveCurrentChartToStorage() {
  const name = $("input-native-name")?.value || "Custom Native";
  const lagnaSign = parseInt($("input-lagna-sign")?.value || "1", 10);
  const lagnaDegree = parseFloat($("input-lagna-degree")?.value || "0") || 0;

  const updatedPlanets = [];
  document.querySelectorAll(".planet-sign-input").forEach(sel => {
    const pId = sel.getAttribute("data-planet");
    const sign = parseInt(sel.value, 10);
    const degree = parseFloat(document.querySelector(`.planet-deg-input[data-planet="${pId}"]`)?.value || "0") || 0;
    const retroEl = document.querySelector(`.planet-retro-input[data-planet="${pId}"]`);
    const meta = PLANETS.find(p => p.id === pId) || {};
    updatedPlanets.push({
      id: pId,
      name: meta.name || pId,
      symbol: meta.symbol || pId.slice(0, 2),
      color: meta.color || "#F59E0B",
      sign,
      degree,
      retrograde: Boolean(retroEl && retroEl.checked)
    });
  });

  const chartObj = hydrateChart({
    ...AppState.currentChart,
    name,
    bio: "User custom configured Kundali",
    lagna: { sign: lagnaSign, degree: lagnaDegree },
    planets: updatedPlanets
  });

  AppState.currentChart = chartObj;
  persistSavedChart(chartObj);
  renderChart();
  renderChartEditor();
  showToast(`Applied & saved "${name}"`);
}


function getSafeFileSlug(chart) {
  const base = (chart.name || "Kundali").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  const dobPart = chart.dob ? `_${chart.dob}` : "";
  return `${base || "Kundali"}${dobPart}_Kundali`;
}

function downloadKundaliJsonFile() {
  const chart = AppState.currentChart;
  persistSavedChart(chart);
  const payload = {
    app: "Bhrigu Saral Paddhati (BSP) Engine v4.0",
    savedAt: new Date().toISOString(),
    chart
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${getSafeFileSlug(chart)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Saved ${getSafeFileSlug(chart)}.json`);
}

function downloadKundaliHtmlFile() {
  const chart = AppState.currentChart;
  const evaluation = evaluateBSPRules(chart);
  const careerData = analyzeMarriageAndCareer(chart);
  const ul = calculateUpapadaLagna(chart);
  const ayanKey = chart.ayanamsha || "lahiri";
  const ayanVal = getAyanamshaValue(ayanKey, chart.dob, chart.tob, chart.tz);
  const svgMarkup = $("kundali-svg")?.outerHTML || "";

  const standaloneHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${chart.name || "Kundali"} — Bhrigu Saral Paddhati Report</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #080C15; color: #E2E8F0; margin: 0; padding: 24px; line-height: 1.5; }
  .wrap { max-width: 860px; margin: 0 auto; }
  .card { background: #0F172A; border: 1px solid #1E293B; border-radius: 14px; padding: 18px; margin-bottom: 18px; }
  h1, h2 { color: #FDE047; margin: 0 0 8px 0; }
  .meta { font-size: 13px; color: #CBD5E1; display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px; }
  .svg-box { max-width: 460px; margin: 12px auto; }
  svg { width: 100%; height: auto; display: block; }
  .kundali-house-poly, .south-grid-box { fill: #0F172A; stroke: #475569; stroke-width: 1.5; }
  .graha-glyph { font-weight: 700; font-size: 11px; }
  .rasi-number { font-size: 10px; fill: #94A3B8; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid #1E293B; padding: 8px; text-align: left; }
  th { background: #131D33; color: #FBBF24; }
  .rule { border: 1px solid #1E293B; border-radius: 8px; padding: 10px; margin-bottom: 8px; background: #0B1222; font-size: 13px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <h1>Bhrigu Saral Paddhati (BSP) Kundali</h1>
    <div class="meta">
      <div><strong>Native:</strong> ${chart.name || "—"}</div>
      <div><strong>DOB:</strong> ${chart.dob || "—"}</div>
      <div><strong>TOB:</strong> ${chart.tob || "—"}</div>
      <div><strong>POB:</strong> ${chart.pob || "—"}</div>
      <div><strong>Ayanamsha:</strong> ${AYANAMSHA_CONFIG[ayanKey]?.label || "Lahiri"} (${formatDMS(ayanVal)})</div>
      <div><strong>Lagna:</strong> ${SIGNS[chart.lagna.sign - 1].name} ${formatDMS(chart.lagna.degree)}</div>
      <div><strong>Upapada (UL):</strong> ${ul.signName} (H${ul.house})</div>
      <div><strong>Career Matrix:</strong> ${careerData.careerVerdict} (Job ${careerData.jobPercent}% / Biz ${careerData.bizPercent}%)</div>
    </div>
  </div>
  <div class="card">
    <h2>Vedic Kundali Chart (${AppState.chartView === "north" ? "North Indian" : "South Indian"})</h2>
    <div class="svg-box">${svgMarkup}</div>
  </div>
  <div class="card">
    <h2>Planetary Placements</h2>
    <table>
      <thead><tr><th>Planet</th><th>Sign</th><th>Degree</th><th>House</th><th>Status</th></tr></thead>
      <tbody>
        ${chart.planets.map(p => `<tr><td>${p.name}</td><td>${SIGNS[p.sign - 1].name}</td><td>${formatDMS(p.degree)}</td><td>House ${getHouseFromSign(p.sign, chart.lagna.sign)}</td><td>${p.retrograde ? "Retrograde (℞)" : "Direct"}</td></tr>`).join("")}
      </tbody>
    </table>
  </div>
  <div class="card">
    <h2>Active BSP Rules (${evaluation.evaluatedRules.filter(r => r.fired).length})</h2>
    ${evaluation.evaluatedRules.filter(r => r.fired).map(r => `<div class="rule"><strong style="color:#FBBF24">${r.rule.name}</strong> (Targets H${r.targetHouses.join(", H")})<br>${r.rule.effects}</div>`).join("")}
  </div>
  <p style="text-align:center;font-size:11px;color:#64748B;">Generated by Bhrigu Saral Paddhati (BSP) Engine v4.0 • Created by Raghav B Joshi</p>
</div>
</body>
</html>`;

  const blob = new Blob([standaloneHtml], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${getSafeFileSlug(chart)}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Saved ${getSafeFileSlug(chart)}.html`);
}

function handleLoadKundaliFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      const loaded = parsed.chart && parsed.chart.lagna ? parsed.chart : parsed;
      if (!loaded || !loaded.lagna || !Array.isArray(loaded.planets)) {
        showToast("Invalid Kundali JSON file.");
        return;
      }
      AppState.currentChart = hydrateChart(loaded);
      persistSavedChart(AppState.currentChart);
      if ($("preset-selector")) $("preset-selector").value = "";
      switchTab("chart");
      showToast(`Opened Kundali for ${AppState.currentChart.name}`);
    } catch {
      showToast("Could not read file — please choose a valid .json Kundali.");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function generatePrintableReport() {
  const chart = AppState.currentChart;
  const evaluation = evaluateBSPRules(chart);
  const careerData = analyzeMarriageAndCareer(chart);
  setHTML("printable-report", `
    <div class="max-w-4xl mx-auto space-y-6">
      <div class="border-b-2 border-slate-900 pb-4 flex justify-between">
        <div>
          <h1 class="text-2xl font-bold font-serif">BHRIGU SARAL PADDHATI (BSP) REPORT</h1>
          <p class="text-xs font-semibold text-amber-700">Created by Raghav B Joshi</p>
        </div>
        <div class="text-right text-xs">
          <p><strong>Native:</strong> ${chart.name}</p>
          <p><strong>DOB / TOB:</strong> ${chart.dob || "—"} ${chart.tob || ""}</p>
          <p><strong>POB:</strong> ${chart.pob || "—"}</p>
          <p><strong>Lagna:</strong> ${SIGNS[chart.lagna.sign - 1].name} ${chart.lagna.degree.toFixed(1)}°</p>
        </div>
      </div>
      <p class="text-xs"><strong>Career Verdict:</strong> ${careerData.careerVerdict} (Job ${careerData.jobPercent}% / Business ${careerData.bizPercent}%)</p>
      <div class="space-y-2 text-xs">
        ${evaluation.evaluatedRules.filter(r => r.fired).map(r => `
          <div class="border p-2.5 rounded"><strong>${r.rule.name}</strong> → H${r.targetHouses.join(", H")}: ${r.rule.effects}</div>
        `).join("")}
      </div>
    </div>
  `);
  window.print();
}

// ==========================================================================
// 8. 3-COLUMN PLACE OF BIRTH (COUNTRY / STATE / PLACE) + GEOCODING ENGINE
// ==========================================================================

const POB_LOCATION_DB = {
  "India": {
    code: "IN",
    tz: 5.5,
    states: {
      "Karnataka": [
        { name: "Bengaluru", lat: 12.9716, lon: 77.5946 },
        { name: "Kalaburagi", lat: 17.3297, lon: 76.8343 },
        { name: "Gulbarga", lat: 17.3297, lon: 76.8343 },
        { name: "Mysuru", lat: 12.2958, lon: 76.6394 },
        { name: "Hubballi", lat: 15.3647, lon: 75.1240 },
        { name: "Dharwad", lat: 15.4589, lon: 75.0078 },
        { name: "Mangaluru", lat: 12.9141, lon: 74.8560 },
        { name: "Belagavi", lat: 15.8497, lon: 74.4977 },
        { name: "Ballari", lat: 15.1394, lon: 76.9214 },
        { name: "Vijayapura", lat: 16.8302, lon: 75.7100 },
        { name: "Bidar", lat: 17.9104, lon: 77.5199 },
        { name: "Raichur", lat: 16.2076, lon: 77.3463 },
        { name: "Yadgir", lat: 16.7700, lon: 77.1376 },
        { name: "Shivamogga", lat: 13.9299, lon: 75.5681 },
        { name: "Davanagere", lat: 14.4644, lon: 75.9218 },
        { name: "Tumakuru", lat: 13.3379, lon: 77.1173 },
        { name: "Udupi", lat: 13.3409, lon: 74.7421 },
        { name: "Hassan", lat: 13.0072, lon: 76.0962 },
        { name: "Mandya", lat: 12.5218, lon: 76.8951 },
        { name: "Bagalkot", lat: 16.1691, lon: 75.6615 },
        { name: "Koppal", lat: 15.3547, lon: 76.1548 },
        { name: "Gadag", lat: 15.4315, lon: 75.6355 },
        { name: "Chitradurga", lat: 14.2251, lon: 76.3980 },
        { name: "Kolar", lat: 13.1362, lon: 78.1291 },
        { name: "Chikkamagaluru", lat: 13.3161, lon: 75.7720 },
        { name: "Karwar", lat: 14.8136, lon: 74.1297 },
        { name: "Haveri", lat: 14.7951, lon: 75.3991 },
        { name: "Ramanagara", lat: 12.7209, lon: 77.2799 },
        { name: "Chikkaballapur", lat: 13.4355, lon: 77.7315 },
        { name: "Madikeri", lat: 12.4244, lon: 75.7382 },
        { name: "Chamarajanagar", lat: 11.9261, lon: 76.9437 },
        { name: "Sedam", lat: 17.1794, lon: 77.2870 },
        { name: "Aland", lat: 17.5675, lon: 76.5688 },
        { name: "Chittapur", lat: 17.1167, lon: 77.0833 },
        { name: "Shahabad", lat: 17.1294, lon: 76.9428 }
      ],
      "Maharashtra": [
        { name: "Mumbai", lat: 19.0760, lon: 72.8777 },
        { name: "Pune", lat: 18.5204, lon: 73.8567 },
        { name: "Nagpur", lat: 21.1458, lon: 79.0882 },
        { name: "Nashik", lat: 19.9975, lon: 73.7898 },
        { name: "Solapur", lat: 17.6599, lon: 75.9064 },
        { name: "Kolhapur", lat: 16.7050, lon: 74.2433 },
        { name: "Chhatrapati Sambhajinagar", lat: 19.8762, lon: 75.3433 },
        { name: "Thane", lat: 19.2183, lon: 72.9781 },
        { name: "Sangli", lat: 16.8524, lon: 74.5815 },
        { name: "Latur", lat: 18.4088, lon: 76.5604 },
        { name: "Satara", lat: 17.6805, lon: 74.0183 },
        { name: "Amravati", lat: 20.9320, lon: 77.7523 }
      ],
      "Telangana": [
        { name: "Hyderabad", lat: 17.3850, lon: 78.4867 },
        { name: "Warangal", lat: 17.9689, lon: 79.5941 },
        { name: "Nizamabad", lat: 18.6725, lon: 78.0941 },
        { name: "Karimnagar", lat: 18.4386, lon: 79.1288 },
        { name: "Khammam", lat: 17.2473, lon: 80.1514 },
        { name: "Mahabubnagar", lat: 16.7488, lon: 78.0035 }
      ],
      "Andhra Pradesh": [
        { name: "Visakhapatnam", lat: 17.6868, lon: 83.2185 },
        { name: "Vijayawada", lat: 16.5062, lon: 80.6480 },
        { name: "Tirupati", lat: 13.6288, lon: 79.4192 },
        { name: "Guntur", lat: 16.3067, lon: 80.4365 },
        { name: "Kurnool", lat: 15.8281, lon: 78.0373 },
        { name: "Anantapur", lat: 14.6819, lon: 77.6006 },
        { name: "Nellore", lat: 14.4426, lon: 79.9865 }
      ],
      "Tamil Nadu": [
        { name: "Chennai", lat: 13.0827, lon: 80.2707 },
        { name: "Coimbatore", lat: 11.0168, lon: 76.9558 },
        { name: "Madurai", lat: 9.9252, lon: 78.1198 },
        { name: "Tiruchirappalli", lat: 10.7905, lon: 78.7047 },
        { name: "Salem", lat: 11.6643, lon: 78.1460 },
        { name: "Vellore", lat: 12.9165, lon: 79.1325 }
      ],
      "Kerala": [
        { name: "Thiruvananthapuram", lat: 8.5241, lon: 76.9366 },
        { name: "Kochi", lat: 9.9312, lon: 76.2673 },
        { name: "Kozhikode", lat: 11.2588, lon: 75.7804 },
        { name: "Thrissur", lat: 10.5276, lon: 76.2144 },
        { name: "Kannur", lat: 11.8745, lon: 75.3704 }
      ],
      "Delhi": [
        { name: "New Delhi", lat: 28.6139, lon: 77.2090 },
        { name: "Delhi", lat: 28.7041, lon: 77.1025 }
      ],
      "Gujarat": [
        { name: "Ahmedabad", lat: 23.0225, lon: 72.5714 },
        { name: "Surat", lat: 21.1702, lon: 72.8311 },
        { name: "Vadodara", lat: 22.3072, lon: 73.1812 },
        { name: "Rajkot", lat: 22.3039, lon: 70.8022 },
        { name: "Gandhinagar", lat: 23.2156, lon: 72.6369 }
      ],
      "Rajasthan": [
        { name: "Jaipur", lat: 26.9124, lon: 75.7873 },
        { name: "Jodhpur", lat: 26.2389, lon: 73.0243 },
        { name: "Udaipur", lat: 24.5854, lon: 73.7125 },
        { name: "Kota", lat: 25.2138, lon: 75.8648 },
        { name: "Ajmer", lat: 26.4499, lon: 74.6399 }
      ],
      "Uttar Pradesh": [
        { name: "Lucknow", lat: 26.8467, lon: 80.9462 },
        { name: "Varanasi", lat: 25.3176, lon: 82.9739 },
        { name: "Prayagraj", lat: 25.4358, lon: 81.8463 },
        { name: "Kanpur", lat: 26.4499, lon: 80.3319 },
        { name: "Agra", lat: 27.1767, lon: 78.0081 },
        { name: "Noida", lat: 28.5355, lon: 77.3910 },
        { name: "Ayodhya", lat: 26.7922, lon: 82.1998 }
      ],
      "Madhya Pradesh": [
        { name: "Indore", lat: 22.7196, lon: 75.8577 },
        { name: "Bhopal", lat: 23.2599, lon: 77.4126 },
        { name: "Ujjain", lat: 23.1765, lon: 75.7885 },
        { name: "Gwalior", lat: 26.2183, lon: 78.1828 },
        { name: "Jabalpur", lat: 23.1815, lon: 79.9864 }
      ],
      "West Bengal": [
        { name: "Kolkata", lat: 22.5726, lon: 88.3639 },
        { name: "Siliguri", lat: 26.7271, lon: 88.3953 },
        { name: "Durgapur", lat: 23.5204, lon: 87.3119 }
      ],
      "Bihar": [
        { name: "Patna", lat: 25.5941, lon: 85.1376 },
        { name: "Gaya", lat: 24.7914, lon: 85.0002 },
        { name: "Muzaffarpur", lat: 26.1209, lon: 85.3647 }
      ],
      "Punjab": [
        { name: "Amritsar", lat: 31.6340, lon: 74.8723 },
        { name: "Ludhiana", lat: 30.9010, lon: 75.8573 },
        { name: "Jalandhar", lat: 31.3260, lon: 75.5762 }
      ],
      "Haryana": [
        { name: "Gurugram", lat: 28.4595, lon: 77.0266 },
        { name: "Faridabad", lat: 28.4089, lon: 77.3178 },
        { name: "Kurukshetra", lat: 29.9695, lon: 76.8783 }
      ],
      "Chandigarh": [{ name: "Chandigarh", lat: 30.7333, lon: 76.7794 }],
      "Goa": [
        { name: "Panaji", lat: 15.4909, lon: 73.8278 },
        { name: "Margao", lat: 15.2832, lon: 73.9862 }
      ],
      "Uttarakhand": [
        { name: "Dehradun", lat: 30.3165, lon: 78.0322 },
        { name: "Haridwar", lat: 29.9457, lon: 78.1642 },
        { name: "Rishikesh", lat: 30.0869, lon: 78.2676 }
      ],
      "Himachal Pradesh": [
        { name: "Shimla", lat: 31.1048, lon: 77.1734 },
        { name: "Dharamshala", lat: 32.2190, lon: 76.3234 }
      ],
      "Jammu and Kashmir": [
        { name: "Srinagar", lat: 34.0837, lon: 74.7973 },
        { name: "Jammu", lat: 32.7266, lon: 74.8570 }
      ],
      "Odisha": [
        { name: "Bhubaneswar", lat: 20.2961, lon: 85.8245 },
        { name: "Puri", lat: 19.8135, lon: 85.8312 },
        { name: "Cuttack", lat: 20.4625, lon: 85.8830 }
      ],
      "Assam": [
        { name: "Guwahati", lat: 26.1445, lon: 91.7362 },
        { name: "Dibrugarh", lat: 27.4728, lon: 94.9120 }
      ],
      "Jharkhand": [
        { name: "Ranchi", lat: 23.3441, lon: 85.3096 },
        { name: "Jamshedpur", lat: 22.8046, lon: 86.2029 }
      ],
      "Chhattisgarh": [
        { name: "Raipur", lat: 21.2514, lon: 81.6296 },
        { name: "Bilaspur", lat: 22.0797, lon: 82.1391 }
      ],
      "Puducherry": [{ name: "Puducherry", lat: 11.9416, lon: 79.8083 }],
      "Tripura": [{ name: "Agartala", lat: 23.8315, lon: 91.2868 }],
      "Meghalaya": [{ name: "Shillong", lat: 25.5788, lon: 91.8933 }],
      "Manipur": [{ name: "Imphal", lat: 24.8170, lon: 93.9368 }],
      "Nagaland": [{ name: "Kohima", lat: 25.6751, lon: 94.1086 }],
      "Arunachal Pradesh": [{ name: "Itanagar", lat: 27.0844, lon: 93.6053 }],
      "Mizoram": [{ name: "Aizawl", lat: 23.7271, lon: 92.7176 }],
      "Sikkim": [{ name: "Gangtok", lat: 27.3389, lon: 88.6065 }],
      "Ladakh": [{ name: "Leh", lat: 34.1526, lon: 77.5771 }],
      "Andaman and Nicobar Islands": [{ name: "Port Blair", lat: 11.6234, lon: 92.7265 }],
      "Dadra and Nagar Haveli and Daman and Diu": [{ name: "Daman", lat: 20.3974, lon: 72.8328 }],
      "Lakshadweep": [{ name: "Kavaratti", lat: 10.5593, lon: 72.6358 }]
    }
  },
  "United States": {
    code: "US",
    tz: -5.0,
    states: {
      "California": [
        { name: "San Francisco", lat: 37.7749, lon: -122.4194, tz: -8.0 },
        { name: "Los Angeles", lat: 34.0522, lon: -118.2437, tz: -8.0 },
        { name: "San Jose", lat: 37.3382, lon: -121.8863, tz: -8.0 }
      ],
      "New York": [{ name: "New York", lat: 40.7128, lon: -74.0060, tz: -5.0 }],
      "Texas": [
        { name: "Houston", lat: 29.7604, lon: -95.3698, tz: -6.0 },
        { name: "Dallas", lat: 32.7767, lon: -96.7970, tz: -6.0 },
        { name: "Austin", lat: 30.2672, lon: -97.7431, tz: -6.0 }
      ],
      "Illinois": [{ name: "Chicago", lat: 41.8781, lon: -87.6298, tz: -6.0 }],
      "Washington": [{ name: "Seattle", lat: 47.6062, lon: -122.3321, tz: -8.0 }],
      "New Jersey": [{ name: "Newark", lat: 40.7357, lon: -74.1724, tz: -5.0 }],
      "Florida": [{ name: "Miami", lat: 25.7617, lon: -80.1918, tz: -5.0 }]
    }
  },
  "United Kingdom": {
    code: "GB",
    tz: 0.0,
    states: {
      "England": [
        { name: "London", lat: 51.5074, lon: -0.1278 },
        { name: "Manchester", lat: 53.4808, lon: -2.2426 },
        { name: "Birmingham", lat: 52.4862, lon: -1.8904 }
      ],
      "Scotland": [{ name: "Edinburgh", lat: 55.9533, lon: -3.1883 }],
      "Wales": [{ name: "Cardiff", lat: 51.4816, lon: -3.1791 }]
    }
  },
  "United Arab Emirates": {
    code: "AE",
    tz: 4.0,
    states: {
      "Dubai": [{ name: "Dubai", lat: 25.2048, lon: 55.2708 }],
      "Abu Dhabi": [{ name: "Abu Dhabi", lat: 24.4539, lon: 54.3773 }],
      "Sharjah": [{ name: "Sharjah", lat: 25.3463, lon: 55.4209 }]
    }
  },
  "Canada": {
    code: "CA",
    tz: -5.0,
    states: {
      "Ontario": [{ name: "Toronto", lat: 43.6532, lon: -79.3832, tz: -5.0 }],
      "British Columbia": [{ name: "Vancouver", lat: 49.2827, lon: -123.1207, tz: -8.0 }],
      "Alberta": [{ name: "Calgary", lat: 51.0447, lon: -114.0719, tz: -7.0 }]
    }
  },
  "Australia": {
    code: "AU",
    tz: 10.0,
    states: {
      "New South Wales": [{ name: "Sydney", lat: -33.8688, lon: 151.2093, tz: 10.0 }],
      "Victoria": [{ name: "Melbourne", lat: -37.8136, lon: 144.9631, tz: 10.0 }],
      "Western Australia": [{ name: "Perth", lat: -31.9505, lon: 115.8605, tz: 8.0 }]
    }
  },
  "Singapore": {
    code: "SG",
    tz: 8.0,
    states: {
      "Singapore": [{ name: "Singapore", lat: 1.3521, lon: 103.8198 }]
    }
  },
  "Germany": {
    code: "DE",
    tz: 1.0,
    states: {
      "Berlin": [{ name: "Berlin", lat: 52.5200, lon: 13.4050 }],
      "Baden-Württemberg": [{ name: "Ulm", lat: 48.4011, lon: 9.9876 }],
      "Hesse": [{ name: "Frankfurt", lat: 50.1109, lon: 8.6821 }],
      "Bavaria": [{ name: "Munich", lat: 48.1351, lon: 11.5820 }]
    }
  },
  "Nepal": {
    code: "NP",
    tz: 5.75,
    states: {
      "Bagmati": [{ name: "Kathmandu", lat: 27.7172, lon: 85.3240 }],
      "Gandaki": [{ name: "Pokhara", lat: 28.2096, lon: 83.9856 }]
    }
  },
  "Sri Lanka": {
    code: "LK",
    tz: 5.5,
    states: {
      "Western": [{ name: "Colombo", lat: 6.9271, lon: 79.8612 }],
      "Central": [{ name: "Kandy", lat: 7.2906, lon: 80.6337 }]
    }
  },
  "Malaysia": {
    code: "MY",
    tz: 8.0,
    states: {
      "Kuala Lumpur": [{ name: "Kuala Lumpur", lat: 3.1390, lon: 101.6869 }]
    }
  },
  "Japan": {
    code: "JP",
    tz: 9.0,
    states: {
      "Tokyo": [{ name: "Tokyo", lat: 35.6762, lon: 139.6503 }]
    }
  },
  "France": {
    code: "FR",
    tz: 1.0,
    states: {
      "Île-de-France": [{ name: "Paris", lat: 48.8566, lon: 2.3522 }]
    }
  },
  "Other": {
    code: "",
    tz: 0.0,
    states: {}
  }
};

function getUtcOffsetFromIana(ianaTz, fallbackLon, countryCode) {
  if ((countryCode || "").toUpperCase() === "IN") return 5.5;
  if (ianaTz) {
    try {
      const parts = new Intl.DateTimeFormat("en-US", { timeZone: ianaTz, timeZoneName: "shortOffset" }).formatToParts(new Date());
      const tzPart = parts.find(p => p.type === "timeZoneName")?.value || "";
      const m = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
      if (m) {
        const sign = m[1] === "-" ? -1 : 1;
        return sign * (parseInt(m[2], 10) + (parseInt(m[3] || "0", 10) / 60));
      }
    } catch {
      // fall through to longitude estimate
    }
  }
  return Math.round(((Number(fallbackLon) || 0) / 15) * 2) / 2;
}

function populateCountryDropdown() {
  const countrySel = $("birth-input-country");
  if (!countrySel) return;
  countrySel.innerHTML = Object.keys(POB_LOCATION_DB)
    .map(c => `<option value="${c}">${c}</option>`)
    .join("");
}

function populateStateDatalist(country) {
  const listEl = $("pob-state-list");
  if (!listEl) return;
  const entry = POB_LOCATION_DB[country];
  const states = entry ? Object.keys(entry.states) : [];
  listEl.innerHTML = states.map(s => `<option value="${s}"></option>`).join("");
}

function populatePlaceDatalist(country, state) {
  const listEl = $("pob-place-list");
  if (!listEl) return;
  const entry = POB_LOCATION_DB[country];
  if (!entry) {
    listEl.innerHTML = "";
    return;
  }
  let places = [];
  const stateKey = Object.keys(entry.states).find(s => s.toLowerCase() === (state || "").trim().toLowerCase());
  if (stateKey) {
    places = entry.states[stateKey];
  } else {
    Object.values(entry.states).forEach(arr => { places = places.concat(arr); });
  }
  listEl.innerHTML = places.map(p => `<option value="${p.name}"></option>`).join("");
}

function tryFillOfflinePlace(country, state, place) {
  const entry = POB_LOCATION_DB[country];
  if (!entry || !place) return false;
  const pLower = place.trim().toLowerCase();
  const stateKey = Object.keys(entry.states).find(s => s.toLowerCase() === (state || "").trim().toLowerCase());
  const searchStates = stateKey ? [stateKey] : Object.keys(entry.states);

  for (const st of searchStates) {
    const match = (entry.states[st] || []).find(item => item.name.toLowerCase() === pLower);
    if (match) {
      if ($("birth-input-state") && !stateKey) $("birth-input-state").value = st;
      if ($("birth-input-lat")) $("birth-input-lat").value = Number(match.lat).toFixed(4);
      if ($("birth-input-lon")) $("birth-input-lon").value = Number(match.lon).toFixed(4);
      if ($("birth-input-tz")) $("birth-input-tz").value = match.tz !== undefined ? match.tz : entry.tz;
      $("pob-search-results")?.classList.add("hidden");
      setText("pob-lookup-status", `Matched ${match.name}, ${st} ✓`);
      return true;
    }
  }
  return false;
}

async function searchPlaceOfBirth() {
  const country = $("birth-input-country")?.value || "India";
  const state = ($("birth-input-state")?.value || "").trim();
  const place = ($("birth-input-place")?.value || "").trim();
  const statusEl = $("pob-lookup-status");
  const resultsEl = $("pob-search-results");
  if (!resultsEl) return;

  if (place.length < 2) {
    resultsEl.classList.add("hidden");
    return;
  }

  // Instant 0ms offline match first
  if (tryFillOfflinePlace(country, state, place)) return;

  if (statusEl) statusEl.textContent = "Searching places...";
  const countryCode = POB_LOCATION_DB[country]?.code || "";

  let items = [];
  // Primary: Open-Meteo Geocoding API (fast, CORS-friendly, includes exact IANA timezone)
  try {
    const params = new URLSearchParams({ name: place, count: "10", language: "en", format: "json" });
    if (countryCode) params.set("countryCode", countryCode);
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`);
    const data = await res.json();
    if (Array.isArray(data.results)) {
      items = data.results.map(r => ({
        name: r.name,
        district: r.admin2 || "",
        state: r.admin1 || "",
        country: r.country || country,
        countryCode: r.country_code || countryCode,
        lat: Number(r.latitude),
        lon: Number(r.longitude),
        tz: getUtcOffsetFromIana(r.timezone, r.longitude, r.country_code || countryCode)
      }));
    }
  } catch {
    // will try fallback below
  }

  // Secondary fallback: OpenStreetMap Nominatim with structured query
  if (items.length === 0) {
    try {
      const qParts = [place, state, country !== "Other" ? country : ""].filter(Boolean).join(", ");
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(qParts)}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        items = data.map(r => {
          const cc = (r.address?.country_code || countryCode || "").toUpperCase();
          return {
            name: r.address?.city || r.address?.town || r.address?.village || r.name || place,
            district: r.address?.state_district || r.address?.county || "",
            state: r.address?.state || state,
            country: r.address?.country || country,
            countryCode: cc,
            lat: Number(r.lat),
            lon: Number(r.lon),
            tz: getUtcOffsetFromIana("", r.lon, cc)
          };
        });
      }
    } catch {
      // offline
    }
  }

  // Filter / prioritize by chosen state if provided
  if (state && items.length > 1) {
    const sLow = state.toLowerCase();
    const stateMatches = items.filter(it => (it.state || "").toLowerCase().includes(sLow));
    if (stateMatches.length > 0) items = stateMatches;
  }

  if (items.length === 0) {
    resultsEl.innerHTML = `<div class="p-2.5 text-slate-400 italic">No online match for "${place}". You can still keep this place name and adjust Lat/Lon below.</div>`;
    resultsEl.classList.remove("hidden");
    if (statusEl) statusEl.textContent = "Not found — enter Lat/Lon manually";
    return;
  }

  resultsEl.innerHTML = items.slice(0, 6).map((it, idx) => {
    const sub = [it.district, it.state, it.country].filter(Boolean).join(", ");
    return `
      <button type="button" data-pob-idx="${idx}" class="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 transition block">
        <div class="font-semibold text-amber-200">${it.name}${sub ? ` <span class="text-slate-400 font-normal">— ${sub}</span>` : ""}</div>
        <div class="text-[10px] text-slate-400 font-mono">Lat: ${it.lat.toFixed(4)}, Lon: ${it.lon.toFixed(4)} • UTC ${it.tz >= 0 ? "+" : ""}${it.tz}</div>
      </button>
    `;
  }).join("");
  resultsEl.classList.remove("hidden");
  if (statusEl) statusEl.textContent = `Found ${Math.min(items.length, 6)} places — tap one`;

  resultsEl.querySelectorAll("[data-pob-idx]").forEach(btn => {
    btn.addEventListener("click", () => {
      const picked = items[Number(btn.getAttribute("data-pob-idx"))];
      if ($("birth-input-place")) $("birth-input-place").value = picked.name;
      if ($("birth-input-state") && picked.state) $("birth-input-state").value = picked.state;
      const matchedCountry = Object.keys(POB_LOCATION_DB).find(c => c.toLowerCase() === (picked.country || "").toLowerCase());
      if ($("birth-input-country") && matchedCountry) $("birth-input-country").value = matchedCountry;
      if ($("birth-input-lat")) $("birth-input-lat").value = picked.lat.toFixed(4);
      if ($("birth-input-lon")) $("birth-input-lon").value = picked.lon.toFixed(4);
      if ($("birth-input-tz")) $("birth-input-tz").value = picked.tz;
      resultsEl.classList.add("hidden");
      if (statusEl) statusEl.textContent = `Selected ${picked.name} ✓`;
    });
  });
}

function parsePobIntoColumns(pobStr) {
  const parts = (pobStr || "").split(",").map(s => s.trim()).filter(Boolean);
  let country = "India", state = "", place = "";
  if (parts.length >= 3) {
    place = parts[0];
    state = parts[1];
    country = parts[parts.length - 1];
  } else if (parts.length === 2) {
    place = parts[0];
    country = parts[1];
  } else if (parts.length === 1) {
    place = parts[0];
  }
  if (country.toUpperCase() === "USA") country = "United States";
  if (country.toUpperCase() === "UK") country = "United Kingdom";
  if (country.toUpperCase() === "UAE") country = "United Arab Emirates";
  if (!POB_LOCATION_DB[country]) country = "Other";
  return { country, state, place };
}

function openBirthModal(open = true, isNewPerson = false) {
  const modal = $("birth-modal");
  if (!modal) return;
  if (open) {
    const c = AppState.currentChart;
    if (isNewPerson) {
      if ($("birth-input-name")) $("birth-input-name").value = "";
      if ($("birth-input-date")) $("birth-input-date").value = "1995-01-01";
      if ($("birth-input-time")) $("birth-input-time").value = "09:30:00";
      if ($("birth-input-country")) $("birth-input-country").value = "India";
      populateStateDatalist("India");
      if ($("birth-input-state")) $("birth-input-state").value = "Karnataka";
      populatePlaceDatalist("India", "Karnataka");
      if ($("birth-input-place")) $("birth-input-place").value = "";
      if ($("birth-input-lat")) $("birth-input-lat").value = 17.3297;
      if ($("birth-input-lon")) $("birth-input-lon").value = 76.8343;
      if ($("birth-input-tz")) $("birth-input-tz").value = 5.5;
    } else {
      const parsed = parsePobIntoColumns(c.pob);
      if ($("birth-input-name")) $("birth-input-name").value = c.name || "";
      if ($("birth-input-date") && c.dob) $("birth-input-date").value = c.dob;
      if ($("birth-input-time") && c.tob) $("birth-input-time").value = c.tob;
      if ($("birth-input-country")) $("birth-input-country").value = parsed.country;
      populateStateDatalist(parsed.country);
      if ($("birth-input-state")) $("birth-input-state").value = parsed.state;
      populatePlaceDatalist(parsed.country, parsed.state);
      if ($("birth-input-place")) $("birth-input-place").value = parsed.place;
      if ($("birth-input-lat") && c.lat !== undefined) $("birth-input-lat").value = c.lat;
      if ($("birth-input-lon") && c.lon !== undefined) $("birth-input-lon").value = c.lon;
      if ($("birth-input-tz") && c.tz !== undefined) $("birth-input-tz").value = c.tz;
    }
    $("pob-search-results")?.classList.add("hidden");
    setText("pob-lookup-status", "Pick Country & State, then select or type Place");
    if ($("birth-input-ayanamsha")) $("birth-input-ayanamsha").value = c.ayanamsha || "lahiri";
    updateModalAyanamshaPreview();
    modal.classList.remove("hidden");
    setTimeout(() => $("birth-input-name")?.focus(), 50);
  } else {
    modal.classList.add("hidden");
  }
}

function updateModalAyanamshaPreview() {
  const sys = $("birth-input-ayanamsha")?.value || "lahiri";
  const dob = $("birth-input-date")?.value || "2000-01-01";
  const tob = $("birth-input-time")?.value || "12:00:00";
  const tz = $("birth-input-tz")?.value || 0;
  const val = getAyanamshaValue(sys, dob, tob, tz);
  setText("modal-ayanamsha-preview", sys === "sayana" ? "Offset: 00° 00' 00\" (Tropical)" : `Offset: ${formatDMS(val)}`);
}

function switchTab(tabId) {
  AppState.activeTab = tabId;
  document.querySelectorAll(".tab-btn").forEach(btn => btn.classList.toggle("active", btn.getAttribute("data-tab") === tabId));
  document.querySelectorAll(".tab-pane").forEach(pane => {
    const isMatch = pane.id === `view-${tabId}`;
    pane.classList.toggle("hidden", !isMatch);
    pane.classList.toggle("active", isMatch);
  });

  if (tabId === "chart") renderChart();
  if (tabId === "marriage-career") renderMarriageCareerTab();
  if (tabId === "nadi-decoder") renderNadiDecoderTab();
  if (tabId === "predictions") renderPredictionsTab();
  if (tabId === "timeline") renderTimelineTab();
  if (tabId === "rules") renderRuleExplorer();
  if (tabId === "editor") renderChartEditor();
}

function setOverlayMode(mode) {
  AppState.overlayMode = mode;
  const bspBtn = $("btn-mode-bsp");
  const trinesBtn = $("btn-mode-trines");
  if (mode === "bsp") {
    if (bspBtn) bspBtn.className = "px-2 py-1 rounded bg-amber-500/20 text-amber-300 font-semibold text-[11px] transition";
    if (trinesBtn) trinesBtn.className = "px-2 py-1 rounded text-slate-400 hover:text-slate-200 font-semibold text-[11px] transition";
  } else {
    if (trinesBtn) trinesBtn.className = "px-2 py-1 rounded bg-indigo-500/25 text-indigo-300 font-semibold text-[11px] transition";
    if (bspBtn) bspBtn.className = "px-2 py-1 rounded text-slate-400 hover:text-slate-200 font-semibold text-[11px] transition";
  }
  renderChart();
}

function initializeApp() {
  // Initialize 3-column Country -> State -> Place selectors
  populateCountryDropdown();
  populateStateDatalist("India");
  populatePlaceDatalist("India", "Karnataka");

  $("birth-input-country")?.addEventListener("change", e => {
    const country = e.target.value;
    populateStateDatalist(country);
    if ($("birth-input-state")) $("birth-input-state").value = "";
    if ($("birth-input-place")) $("birth-input-place").value = "";
    populatePlaceDatalist(country, "");
    const tz = POB_LOCATION_DB[country]?.tz;
    if (tz !== undefined && $("birth-input-tz")) $("birth-input-tz").value = tz;
    $("pob-search-results")?.classList.add("hidden");
  });

  $("birth-input-state")?.addEventListener("input", e => {
    const country = $("birth-input-country")?.value || "India";
    populatePlaceDatalist(country, e.target.value);
  });

  let pobTimer = null;
  $("birth-input-place")?.addEventListener("input", e => {
    const country = $("birth-input-country")?.value || "India";
    const state = $("birth-input-state")?.value || "";
    if (tryFillOfflinePlace(country, state, e.target.value)) return;
    clearTimeout(pobTimer);
    pobTimer = setTimeout(() => searchPlaceOfBirth(), 400);
  });
  $("birth-input-place")?.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      searchPlaceOfBirth();
    }
  });
  $("btn-search-pob")?.addEventListener("click", searchPlaceOfBirth);

  // Tabs & quick pills
  document.querySelectorAll(".tab-btn").forEach(btn => btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab"))));
  $("quick-pill-marriage-career")?.addEventListener("click", () => switchTab("marriage-career"));
  $("quick-pill-nadi-decoder")?.addEventListener("click", () => switchTab("nadi-decoder"));

  // Marriage/Career sub-pills
  $("subpill-career")?.addEventListener("click", () => applyMarriageCareerSubView("career"));
  $("subpill-marriage")?.addEventListener("click", () => applyMarriageCareerSubView("marriage"));
  $("subpill-both")?.addEventListener("click", () => applyMarriageCareerSubView("both"));

  // Birth Chart Modal (New Person vs Edit Current)
  $("btn-open-birth-modal")?.addEventListener("click", () => openBirthModal(true, true));
  $("btn-quick-recalc")?.addEventListener("click", () => openBirthModal(true, false));
  $("btn-close-birth-modal")?.addEventListener("click", () => openBirthModal(false));
  $("btn-cancel-birth-modal")?.addEventListener("click", () => openBirthModal(false));
  $("birth-modal")?.addEventListener("click", e => { if (e.target.id === "birth-modal") openBirthModal(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") openBirthModal(false); });
  $("birth-input-ayanamsha")?.addEventListener("change", updateModalAyanamshaPreview);
  $("birth-input-date")?.addEventListener("change", updateModalAyanamshaPreview);
  $("birth-input-time")?.addEventListener("change", updateModalAyanamshaPreview);
  $("birth-input-tz")?.addEventListener("input", updateModalAyanamshaPreview);

  // Save & Open Kundali File controls (directly in Kundali view)
  $("btn-save-kundali-json")?.addEventListener("click", downloadKundaliJsonFile);
  $("btn-save-kundali-html")?.addEventListener("click", downloadKundaliHtmlFile);
  $("btn-load-kundali-file")?.addEventListener("click", () => $("input-load-kundali-file")?.click());
  $("input-load-kundali-file")?.addEventListener("change", handleLoadKundaliFile);

  $("birth-details-form")?.addEventListener("submit", e => {
    e.preventDefault();
    const country = $("birth-input-country")?.value || "";
    const state = ($("birth-input-state")?.value || "").trim();
    const place = ($("birth-input-place")?.value || "").trim();
    const pobLabel = [place, state, country !== "Other" ? country : ""].filter(Boolean).join(", ")
      || `${Number($("birth-input-lat")?.value || 0).toFixed(2)}°N, ${Number($("birth-input-lon")?.value || 0).toFixed(2)}°E`;

    AppState.currentChart = calculateBirthChartFromDetails({
      name: $("birth-input-name")?.value,
      gender: $("birth-input-gender")?.value,
      dob: $("birth-input-date")?.value,
      tob: $("birth-input-time")?.value,
      pob: pobLabel,
      lat: $("birth-input-lat")?.value,
      lon: $("birth-input-lon")?.value,
      tz: $("birth-input-tz")?.value,
      ayanamsha: $("birth-input-ayanamsha")?.value
    });

    persistSavedChart(AppState.currentChart);
    if ($("preset-selector")) $("preset-selector").value = "";
    openBirthModal(false);
    switchTab(AppState.activeTab);
    showToast(`Generated & saved Kundali for ${AppState.currentChart.name}`);
  });

  // Header Ayanamsha live switcher
  $("header-ayanamsha-select")?.addEventListener("change", e => {
    shiftChartAyanamsha(AppState.currentChart, e.target.value);
    switchTab(AppState.activeTab);
    showToast(`Switched Ayanamsha to ${AYANAMSHA_CONFIG[e.target.value]?.label || e.target.value}`);
  });

  // Presets
  $("preset-selector")?.addEventListener("change", e => {
    if (PRESET_CHARTS[e.target.value]) {
      AppState.currentChart = hydrateChart(PRESET_CHARTS[e.target.value]);
      switchTab(AppState.activeTab);
    }
  });

  // North/South & Overlay mode
  $("toggle-north")?.addEventListener("click", () => {
    AppState.chartView = "north";
    $("toggle-north").className = "px-2.5 py-1 text-xs rounded font-medium bg-amber-500/20 text-amber-300 transition";
    $("toggle-south").className = "px-2.5 py-1 text-xs rounded font-medium text-slate-400 hover:text-slate-200 transition";
    setText("chart-style-badge", "North Style");
    renderChart();
  });
  $("toggle-south")?.addEventListener("click", () => {
    AppState.chartView = "south";
    $("toggle-south").className = "px-2.5 py-1 text-xs rounded font-medium bg-amber-500/20 text-amber-300 transition";
    $("toggle-north").className = "px-2.5 py-1 text-xs rounded font-medium text-slate-400 hover:text-slate-200 transition";
    setText("chart-style-badge", "South Style");
    renderChart();
  });
  $("btn-mode-bsp")?.addEventListener("click", () => setOverlayMode("bsp"));
  $("btn-mode-trines")?.addEventListener("click", () => setOverlayMode("trines"));

  $("select-planet-ray")?.addEventListener("change", e => {
    AppState.selectedPlanetRay = e.target.value;
    renderChart();
  });
  $("btn-print-report")?.addEventListener("click", generatePrintableReport);

  // Timeline
  $("timeline-age-slider")?.addEventListener("input", e => {
    AppState.selectedAge = Number(e.target.value);
    renderTimelineTab();
  });
  document.querySelectorAll(".age-chip").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".age-chip").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      AppState.selectedAge = Number(btn.getAttribute("data-age"));
      renderTimelineTab();
    });
  });

  // Nadi progression wheel
  $("nadi-progression-age")?.addEventListener("input", renderNadiProgressionWheel);

  // Rules
  $("rule-search-input")?.addEventListener("input", e => {
    AppState.searchRuleQuery = e.target.value;
    renderRuleExplorer();
  });
  document.querySelectorAll(".rule-filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".rule-filter-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      AppState.filterRulePlanet = btn.getAttribute("data-rule-filter");
      renderRuleExplorer();
    });
  });

  // Editor
  $("btn-save-chart")?.addEventListener("click", saveCurrentChartToStorage);
  $("btn-reset-form")?.addEventListener("click", () => {
    AppState.currentChart = hydrateChart(PRESET_CHARTS["classic-bhrigu"]);
    renderChart();
    renderChartEditor();
  });
  $("btn-export-json")?.addEventListener("click", () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(AppState.currentChart, null, 2));
    const dlAnchor = document.createElement("a");
    dlAnchor.setAttribute("href", dataStr);
    dlAnchor.setAttribute("download", `${AppState.currentChart.name || "bsp_chart"}.json`);
    dlAnchor.click();
  });

  renderChart();
}

window.addEventListener("DOMContentLoaded", initializeApp);