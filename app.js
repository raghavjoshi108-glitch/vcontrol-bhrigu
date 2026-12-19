/**
 * Bhrigu Saral Paddhati (BSP) Engine v4.0 - Core Application Logic
 * Includes Typeable Place of Birth (City/District/State/Country) Search + Multi-Ayanamsha
 * Verified against index.html & bsp-rules.js (v4.0)
 * Created by Raghav B Joshi
 */

const AYANAMSHA_CONFIG = {
  lahiri: { label: "Lahiri", offsetFromLahiriDeg: 0 },
  raman: { label: "Raman", offsetFromLahiriDeg: -1.45 },
  kp: { label: "KP", offsetFromLahiriDeg: -0.10 },
  yukteshwar: { label: "Yukteshwar", offsetFromLahiriDeg: -1.22 },
  true_chitra: { label: "True Chitra", offsetFromLahiriDeg: 0.04 },
  sayana: { label: "Sayana (0°)", offsetFromLahiriDeg: null }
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
// 1. ASTROLOGICAL & AYANAMSHA COMPUTATION ENGINE
// ==========================================================================

function getHouseFromSign(planetSign, lagnaSign) {
  return ((planetSign - lagnaSign + 12) % 12) + 1;
}

function getSignFromHouse(houseNumber, lagnaSign) {
  return ((lagnaSign - 1 + houseNumber - 1) % 12) + 1;
}

function getAbsoluteLongitude(sign, degree) {
  return (((sign - 1) * 30 + degree) % 360 + 360) % 360;
}

function formatDegMin(deg) {
  const norm = ((deg % 360) + 360) % 360;
  const d = Math.floor(norm);
  const m = Math.floor((norm - d) * 60);
  return `${String(d).padStart(2, "0")}°${String(m).padStart(2, "0")}'`;
}

function computeLahiriAyanamsha(dobStr) {
  const date = dobStr ? new Date(`${dobStr}T00:00:00Z`) : new Date("2000-01-01T00:00:00Z");
  const yearDecimal = 2000 + (date.getTime() - Date.UTC(2000, 0, 1)) / (365.2425 * 86400000);
  const j2000Deg = 23 + 51 / 60 + 25.5 / 3600; // J2000 Lahiri ~23°51'25.5"
  return j2000Deg + (yearDecimal - 2000) * (50.29 / 3600);
}

function getAyanamshaValue(systemKey, dobStr) {
  if (systemKey === "sayana") return 0;
  const cfg = AYANAMSHA_CONFIG[systemKey] || AYANAMSHA_CONFIG.lahiri;
  return Math.max(0, computeLahiriAyanamsha(dobStr) + (cfg.offsetFromLahiriDeg || 0));
}

function shiftChartAyanamsha(chart, newSystemKey) {
  const oldSystemKey = chart.ayanamsha || "lahiri";
  if (oldSystemKey === newSystemKey) return;
  const oldAyan = getAyanamshaValue(oldSystemKey, chart.dob);
  const newAyan = getAyanamshaValue(newSystemKey, chart.dob);
  const delta = oldAyan - newAyan; // sidereal = tropical - ayan

  const lagnaLong = (getAbsoluteLongitude(chart.lagna.sign, chart.lagna.degree) + delta + 360) % 360;
  chart.lagna.sign = Math.floor(lagnaLong / 30) + 1;
  chart.lagna.degree = lagnaLong % 30;

  chart.planets.forEach(p => {
    const pLong = (getAbsoluteLongitude(p.sign, p.degree) + delta + 360) % 360;
    p.sign = Math.floor(pLong / 30) + 1;
    p.degree = pLong % 30;
  });

  chart.ayanamsha = newSystemKey;
}

function getNakshatraDetails(totalDegree) {
  const normDeg = ((totalDegree % 360) + 360) % 360;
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

/**
 * Computes a sidereal Kundali from DOB, TOB, POB & Ayanamsha
 */
function calculateBirthChartFromDetails({ name, gender, dob, tob, pob, lat, lon, tz, ayanamsha }) {
  const [y, m, d] = (dob || "1990-01-01").split("-").map(Number);
  const [hh = 6, mm = 0, ss = 0] = (tob || "06:00:00").split(":").map(Number);
  const utcHours = hh + mm / 60 + ss / 3600 - (Number(tz) || 0);
  const jd = Date.UTC(y, (m || 1) - 1, d || 1) / 86400000 + 2440587.5 + utcHours / 24;
  const daysSinceJ2000 = jd - 2451545.0;

  const ayan = getAyanamshaValue(ayanamsha, dob);
  const toSidereal = tropDeg => (((tropDeg - ayan) % 360) + 360) % 360;

  // Mean tropical longitudes with basic equation-of-center correction for Sun & Moon
  const sunMean = (280.460 + 0.9856474 * daysSinceJ2000) % 360;
  const sunAnom = ((357.528 + 0.9856003 * daysSinceJ2000) * Math.PI) / 180;
  const sunTrop = sunMean + 1.915 * Math.sin(sunAnom) + 0.020 * Math.sin(2 * sunAnom);

  const moonMean = (218.316 + 13.176396 * daysSinceJ2000) % 360;
  const moonAnom = ((134.963 + 13.064993 * daysSinceJ2000) * Math.PI) / 180;
  const moonTrop = moonMean + 6.289 * Math.sin(moonAnom);

  const marsTrop = (355.43 + 0.524039 * daysSinceJ2000) % 360;
  const mercTrop = sunTrop + 14 * Math.sin(((252.25 + 4.092334 * daysSinceJ2000) * Math.PI) / 180);
  const jupTrop = (34.35 + 0.083085 * daysSinceJ2000) % 360;
  const venTrop = sunTrop + 32 * Math.sin(((181.98 + 1.60213 * daysSinceJ2000) * Math.PI) / 180);
  const satTrop = (50.08 + 0.033444 * daysSinceJ2000) % 360;
  const rahuTrop = (125.04 - 0.052954 * daysSinceJ2000) % 360;

  // Local Sidereal Time & Ascendant (Lagna)
  const gmst = (280.46061837 + 360.98564736629 * daysSinceJ2000) % 360;
  const lstDeg = ((gmst + Number(lon || 0)) % 360 + 360) % 360;
  const lstRad = (lstDeg * Math.PI) / 180;
  const latRad = (Number(lat || 0) * Math.PI) / 180;
  const oblRad = (23.4393 * Math.PI) / 180;

  const ascRad = Math.atan2(
    Math.cos(lstRad),
    -(Math.sin(lstRad) * Math.cos(oblRad) + Math.tan(latRad) * Math.sin(oblRad))
  );
  const ascTrop = ((ascRad * 180) / Math.PI + 360) % 360;
  const lagnaLong = toSidereal(ascTrop);

  const rahuSid = toSidereal(rahuTrop);
  const rawMap = [
    { id: "Sun", long: toSidereal(sunTrop), retrograde: false },
    { id: "Moon", long: toSidereal(moonTrop), retrograde: false },
    { id: "Mars", long: toSidereal(marsTrop), retrograde: false },
    { id: "Mercury", long: toSidereal(mercTrop), retrograde: false },
    { id: "Jupiter", long: toSidereal(jupTrop), retrograde: false },
    { id: "Venus", long: toSidereal(venTrop), retrograde: false },
    { id: "Saturn", long: toSidereal(satTrop), retrograde: false },
    { id: "Rahu", long: rahuSid, retrograde: true },
    { id: "Ketu", long: (rahuSid + 180) % 360, retrograde: true }
  ];

  const planets = rawMap.map(item => {
    const meta = PLANETS.find(p => p.id === item.id);
    return {
      id: item.id,
      name: meta.name,
      symbol: meta.symbol,
      color: meta.color,
      sign: Math.floor(item.long / 30) + 1,
      degree: item.long % 30,
      retrograde: item.retrograde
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
    bio: `Computed Sidereal Chart (${AYANAMSHA_CONFIG[ayanamsha]?.label || "Lahiri"})`,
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
  const ayanVal = getAyanamshaValue(ayanKey, chart.dob);
  const ayanLabel = `${AYANAMSHA_CONFIG[ayanKey]?.label || "Lahiri"} ${formatDegMin(ayanVal)}`;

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
  setText("strip-profile-ayanamsha", `${AYANAMSHA_CONFIG[ayanKey]?.label || "Lahiri"} (${formatDegMin(ayanVal)})`);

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
// 8. LIVE PLACE OF BIRTH SEARCH, MODAL, NAVIGATION & INITIALIZATION
// ==========================================================================

async function searchPlaceOfBirth(query) {
  const q = (query || "").trim();
  const statusEl = $("pob-lookup-status");
  const resultsEl = $("pob-search-results");
  if (!resultsEl) return;

  if (q.length < 2) {
    resultsEl.classList.add("hidden");
    return;
  }

  if (statusEl) statusEl.textContent = "Searching...";
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const items = await res.json();

    if (!Array.isArray(items) || items.length === 0) {
      resultsEl.innerHTML = `<div class="p-2.5 text-slate-400 italic">No match found. You can still keep your typed place name and enter Lat/Lon manually.</div>`;
      resultsEl.classList.remove("hidden");
      if (statusEl) statusEl.textContent = "No match found";
      return;
    }

    resultsEl.innerHTML = items.map((item, i) => `
      <button type="button" data-pob-idx="${i}" class="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 transition block">
        <div class="font-medium text-amber-200">${item.display_name}</div>
        <div class="text-[10px] text-slate-400 font-mono">Lat: ${Number(item.lat).toFixed(4)}, Lon: ${Number(item.lon).toFixed(4)}</div>
      </button>
    `).join("");
    resultsEl.classList.remove("hidden");
    if (statusEl) statusEl.textContent = `Found ${items.length} places — tap one`;

    resultsEl.querySelectorAll("[data-pob-idx]").forEach(btn => {
      btn.addEventListener("click", () => {
        const picked = items[Number(btn.getAttribute("data-pob-idx"))];
        const lat = Number(picked.lat);
        const lon = Number(picked.lon);
        const cc = (picked.address?.country_code || "").toLowerCase();
        const tz = cc === "in" ? 5.5 : Math.round((lon / 15) * 2) / 2;

        if ($("birth-input-pob")) $("birth-input-pob").value = picked.display_name;
        if ($("birth-input-lat")) $("birth-input-lat").value = lat.toFixed(4);
        if ($("birth-input-lon")) $("birth-input-lon").value = lon.toFixed(4);
        if ($("birth-input-tz")) $("birth-input-tz").value = tz;
        if ($("birth-city-preset")) $("birth-city-preset").value = "";
        resultsEl.classList.add("hidden");
        if (statusEl) statusEl.textContent = "Coordinates filled ✓";
      });
    });
  } catch {
    // Offline fallback: filter local GLOBAL_CITIES
    const matches = (typeof GLOBAL_CITIES !== "undefined" ? GLOBAL_CITIES : [])
      .filter(c => c.city.toLowerCase().includes(q.toLowerCase()));
    if (matches.length > 0) {
      resultsEl.innerHTML = matches.map((c, i) => `
        <button type="button" data-local-pob="${i}" class="w-full text-left px-3 py-2 hover:bg-slate-800 text-slate-200 transition block">
          <div class="font-medium text-amber-200">${c.city}</div>
          <div class="text-[10px] text-slate-400 font-mono">Lat: ${c.lat}, Lon: ${c.lon} (Offline preset)</div>
        </button>
      `).join("");
      resultsEl.classList.remove("hidden");
      resultsEl.querySelectorAll("[data-local-pob]").forEach(btn => {
        btn.addEventListener("click", () => {
          const picked = matches[Number(btn.getAttribute("data-local-pob"))];
          if ($("birth-input-pob")) $("birth-input-pob").value = picked.city;
          if ($("birth-input-lat")) $("birth-input-lat").value = picked.lat;
          if ($("birth-input-lon")) $("birth-input-lon").value = picked.lon;
          if ($("birth-input-tz")) $("birth-input-tz").value = picked.tz;
          resultsEl.classList.add("hidden");
          if (statusEl) statusEl.textContent = "Preset filled ✓";
        });
      });
    } else if (statusEl) {
      statusEl.textContent = "Offline — use preset or manual Lat/Lon";
    }
  }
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
      if ($("birth-input-pob")) $("birth-input-pob").value = "";
      if ($("birth-input-lat")) $("birth-input-lat").value = 12.9716;
      if ($("birth-input-lon")) $("birth-input-lon").value = 77.5946;
      if ($("birth-input-tz")) $("birth-input-tz").value = 5.5;
      if ($("birth-city-preset")) $("birth-city-preset").value = "";
    } else {
      if ($("birth-input-name")) $("birth-input-name").value = c.name || "";
      if ($("birth-input-date") && c.dob) $("birth-input-date").value = c.dob;
      if ($("birth-input-time") && c.tob) $("birth-input-time").value = c.tob;
      if ($("birth-input-pob")) $("birth-input-pob").value = c.pob || "";
      if ($("birth-input-lat") && c.lat !== undefined) $("birth-input-lat").value = c.lat;
      if ($("birth-input-lon") && c.lon !== undefined) $("birth-input-lon").value = c.lon;
      if ($("birth-input-tz") && c.tz !== undefined) $("birth-input-tz").value = c.tz;
    }
    $("pob-search-results")?.classList.add("hidden");
    setText("pob-lookup-status", "Type any place & tap Find");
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
  const val = getAyanamshaValue(sys, dob);
  setText("modal-ayanamsha-preview", sys === "sayana" ? "Offset: 0° 00' (Tropical)" : `Offset: ~${formatDegMin(val)}`);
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
  // Populate city presets & sync with typeable POB input
  const citySelect = $("birth-city-preset");
  if (citySelect && typeof GLOBAL_CITIES !== "undefined") {
    citySelect.innerHTML = `<option value="" disabled selected>-- Or pick a quick preset city --</option>` +
      GLOBAL_CITIES.map((c, idx) => `<option value="${idx}">${c.city}</option>`).join("");
    citySelect.addEventListener("change", e => {
      const city = GLOBAL_CITIES[Number(e.target.value)];
      if (!city) return;
      if ($("birth-input-pob")) $("birth-input-pob").value = city.city;
      if ($("birth-input-lat")) $("birth-input-lat").value = city.lat;
      if ($("birth-input-lon")) $("birth-input-lon").value = city.lon;
      if ($("birth-input-tz")) $("birth-input-tz").value = city.tz;
      $("pob-search-results")?.classList.add("hidden");
      setText("pob-lookup-status", "Preset filled ✓");
    });
  }

  // Live Place of Birth search (typeable City, District, State, Country)
  let pobTimer = null;
  $("birth-input-pob")?.addEventListener("input", e => {
    clearTimeout(pobTimer);
    pobTimer = setTimeout(() => searchPlaceOfBirth(e.target.value), 450);
  });
  $("birth-input-pob")?.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      searchPlaceOfBirth(e.target.value);
    }
  });
  $("btn-search-pob")?.addEventListener("click", () => {
    searchPlaceOfBirth($("birth-input-pob")?.value);
  });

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

  $("birth-details-form")?.addEventListener("submit", e => {
    e.preventDefault();
    const typedPob = ($("birth-input-pob")?.value || "").trim();
    const cityIdx = $("birth-city-preset")?.value;
    const pobLabel = typedPob
      || (cityIdx !== "" && cityIdx !== undefined && GLOBAL_CITIES[Number(cityIdx)] ? GLOBAL_CITIES[Number(cityIdx)].city : "")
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