/**
 * Bhrigu Saral Paddhati (BSP) Engine - Core Application Logic
 * Chart Computation, Interactive SVG Visualizers, BSP Rule Evaluator, Marriage & Career Guidance Engine, Timeline & Exporter.
 * Created by Raghav B Joshi
 */

// Application State
const AppState = {
  currentChart: JSON.parse(JSON.stringify(PRESET_CHARTS["steve-jobs"])),
  chartView: "north", // 'north' or 'south'
  activeTab: "chart",
  selectedHouse: 1,
  selectedPlanetRay: "ALL", // 'ALL', 'Jupiter', 'Saturn', etc.
  selectedAge: 36,
  marriageCareerSubView: "career", // 'career', 'marriage', 'both'
  savedCharts: [],
  evaluatedRules: []
};

// ==========================================================================
// 1. ASTROLOGICAL COMPUTATION ENGINE
// ==========================================================================

/**
 * Calculates house number (1-12) for a given zodiac sign relative to Lagna
 */
function getHouseFromSign(planetSign, lagnaSign) {
  return ((planetSign - lagnaSign + 12) % 12) + 1;
}

/**
 * Calculates sign number (1-12) for a given house relative to Lagna
 */
function getSignFromHouse(houseNumber, lagnaSign) {
  return ((lagnaSign - 1 + houseNumber - 1) % 12) + 1;
}

/**
 * Computes absolute zodiac longitude in degrees (0.0 to 359.99)
 */
function getAbsoluteLongitude(sign, degree) {
  return (sign - 1) * 30 + degree;
}

/**
 * Calculates Nakshatra details from absolute longitude
 */
function getNakshatraDetails(totalDegree) {
  const normDeg = ((totalDegree % 360) + 360) % 360;
  const nakIndex = Math.floor(normDeg / (360 / 27));
  const pada = Math.floor((normDeg % (360 / 27)) / (360 / 108)) + 1;
  return {
    name: NAKSHATRAS[nakIndex] || "Ashwini",
    index: nakIndex + 1,
    pada: pada
  };
}

/**
 * Calculates the exact Bhrigu Bindu (BB) = Rahu-Moon Midpoint
 */
function calculateBhriguBindu(rahuLong, moonLong, lagnaSign) {
  const arc = (moonLong - rahuLong + 360) % 360;
  const bbLong = (rahuLong + (arc / 2)) % 360;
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

/**
 * Builds full house occupation map
 */
function buildHouseMap(chart) {
  const lagnaSign = chart.lagna.sign;
  const houses = [];

  for (let h = 1; h <= 12; h++) {
    const signNum = getSignFromHouse(h, lagnaSign);
    const signObj = SIGNS[signNum - 1];
    const houseInfo = HOUSES_INFO[h - 1];

    houses.push({
      houseNumber: h,
      signNumber: signNum,
      signName: signObj.name,
      sanskritSign: signObj.sanskrit,
      lord: signObj.lord,
      karaka: houseInfo.karaka,
      theme: houseInfo.theme,
      occupants: [],
      bspRaysReceived: []
    });
  }

  // Populate occupants
  chart.planets.forEach(p => {
    const hNum = getHouseFromSign(p.sign, lagnaSign);
    houses[hNum - 1].occupants.push(p);
  });

  return houses;
}

// ==========================================================================
// 2. BHRIGU SARAL PADDHATI (BSP) RULE EVALUATOR
// ==========================================================================

/**
 * Runs all 30 BSP rules against the active chart
 */
function evaluateBSPRules(chart) {
  const lagnaSign = chart.lagna.sign;
  const results = [];
  const houseTargetMap = {};

  for (let i = 1; i <= 12; i++) {
    houseTargetMap[i] = [];
  }

  const findPlanet = id => chart.planets.find(p => p.id === id);

  BSP_RULES.forEach(rule => {
    let fired = false;
    let targetHouses = [];
    let sourceHouse = null;
    let notes = "";

    const pObj = findPlanet(rule.planet);

    if (pObj) {
      sourceHouse = getHouseFromSign(pObj.sign, lagnaSign);

      if (rule.targetOffset > 0) {
        const primaryTarget = ((sourceHouse - 1 + (rule.targetOffset - 1)) % 12) + 1;
        targetHouses.push(primaryTarget);
        fired = true;

        // Check Retrograde Dual Projection (Rule 18)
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
            notes = `Jupiter's 10th Ray and Saturn's 3rd Ray converge concurrently onto House ${jup10th}! Absolute destiny manifestation.`;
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
          notes = `Bhrigu Bindu is stationed in House ${bb.house} (${bb.signName} ${bb.degree.toFixed(1)}°). Activated by major transits.`;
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
          sourceHouse: sourceHouse,
          targetHouse: th,
          effects: rule.effects
        });
      });

      results.push({
        rule: rule,
        fired: true,
        sourceHouse: sourceHouse,
        targetHouses: targetHouses,
        notes: notes
      });
    }
  });

  return {
    evaluatedRules: results,
    houseTargetMap: houseTargetMap
  };
}

// ==========================================================================
// 3. SVG KUNDALI RENDERERS (NORTH & SOUTH INDIAN)
// ==========================================================================

function renderNorthIndianChart(svg, chart, houseMap, houseTargetMap, selectedHouse, planetRayFilter) {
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

  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
  defs.innerHTML = `
    <linearGradient id="goldRayGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.9" />
      <stop offset="100%" stop-color="#FDE047" stop-opacity="0.3" />
    </linearGradient>
    <filter id="glowEffect" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="3" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  `;
  svg.appendChild(defs);

  const polyGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  polyGroup.setAttribute("id", "kundali-polygons");

  for (let h = 1; h <= 12; h++) {
    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    poly.setAttribute("points", housePolygons[h]);
    poly.setAttribute("data-house", h);

    let cls = "kundali-house-poly";
    if (h === selectedHouse) cls += " selected";

    const rays = houseTargetMap[h] || [];
    if (planetRayFilter !== "NONE" && rays.length > 0) {
      if (planetRayFilter === "ALL" || rays.some(r => r.planet === planetRayFilter)) {
        if (rays.some(r => r.planet === "Jupiter")) cls += " targeted";
        else if (rays.some(r => r.planet === "Saturn")) cls += " saturn-targeted";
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

  // Group for BSP Rays
  const rayGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  rayGroup.setAttribute("id", "kundali-rays");

  if (planetRayFilter !== "NONE") {
    chart.planets.forEach(p => {
      if (planetRayFilter !== "ALL" && p.id !== planetRayFilter) return;

      const srcHouse = getHouseFromSign(p.sign, chart.lagna.sign);
      const srcCoord = houseCenters[srcHouse];

      BSP_RULES.filter(r => r.planet === p.id && r.targetOffset > 0).forEach(rule => {
        const tgtHouse = ((srcHouse - 1 + (rule.targetOffset - 1)) % 12) + 1;
        const tgtCoord = houseCenters[tgtHouse];

        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const midX = (srcCoord.x + tgtCoord.x) / 2 + (srcCoord.y - tgtCoord.y) * 0.2;
        const midY = (srcCoord.y + tgtCoord.y) / 2 + (tgtCoord.x - srcCoord.x) * 0.2;
        const d = `M ${srcCoord.x} ${srcCoord.y} Q ${midX} ${midY} ${tgtCoord.x} ${tgtCoord.y}`;

        path.setAttribute("d", d);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", p.color || "#F59E0B");
        path.setAttribute("stroke-width", "2.2");
        path.setAttribute("class", "bsp-ray-line");
        rayGroup.appendChild(path);

        const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        circle.setAttribute("cx", tgtCoord.x);
        circle.setAttribute("cy", tgtCoord.y);
        circle.setAttribute("r", "5");
        circle.setAttribute("fill", p.color || "#F59E0B");
        circle.setAttribute("opacity", "0.85");
        circle.setAttribute("filter", "url(#glowEffect)");
        rayGroup.appendChild(circle);
      });
    });
  }
  svg.appendChild(rayGroup);

  // Group for Labels and Planets
  const labelGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  labelGroup.setAttribute("id", "kundali-labels");

  for (let h = 1; h <= 12; h++) {
    const hData = houseMap[h - 1];
    const center = houseCenters[h];

    const signText = document.createElementNS("http://www.w3.org/2000/svg", "text");
    signText.setAttribute("x", center.x);
    signText.setAttribute("y", center.y - 20);
    signText.setAttribute("text-anchor", "middle");
    signText.setAttribute("class", "rasi-number");
    signText.textContent = `${hData.signNumber} (${hData.signName.substring(0, 3)})`;
    labelGroup.appendChild(signText);

    const houseNumText = document.createElementNS("http://www.w3.org/2000/svg", "text");
    houseNumText.setAttribute("x", center.x);
    houseNumText.setAttribute("y", center.y - 32);
    houseNumText.setAttribute("text-anchor", "middle");
    houseNumText.setAttribute("font-size", "8");
    houseNumText.setAttribute("fill", "#64748B");
    houseNumText.textContent = `H${h}`;
    labelGroup.appendChild(houseNumText);

    if (hData.occupants.length > 0) {
      hData.occupants.forEach((p, idx) => {
        const pText = document.createElementNS("http://www.w3.org/2000/svg", "text");
        const yOffset = center.y + (idx * 14);
        pText.setAttribute("x", center.x);
        pText.setAttribute("y", yOffset);
        pText.setAttribute("text-anchor", "middle");
        pText.setAttribute("class", "graha-glyph");
        pText.setAttribute("fill", p.color || "#FBBF24");

        const retroMark = p.retrograde ? "℞" : "";
        pText.textContent = `${p.symbol} ${p.degree.toFixed(0)}°${retroMark}`;
        labelGroup.appendChild(pText);
      });
    }

    const rahu = chart.planets.find(p => p.id === "Rahu");
    const moon = chart.planets.find(p => p.id === "Moon");
    if (rahu && moon) {
      const bb = calculateBhriguBindu(
        getAbsoluteLongitude(rahu.sign, rahu.degree),
        getAbsoluteLongitude(moon.sign, moon.degree),
        chart.lagna.sign
      );
      if (bb.house === h) {
        const bbBadge = document.createElementNS("http://www.w3.org/2000/svg", "text");
        bbBadge.setAttribute("x", center.x);
        bbBadge.setAttribute("y", center.y + (hData.occupants.length * 14) + 12);
        bbBadge.setAttribute("text-anchor", "middle");
        bbBadge.setAttribute("font-size", "9");
        bbBadge.setAttribute("font-weight", "bold");
        bbBadge.setAttribute("fill", "#10B981");
        bbBadge.textContent = "★ BB";
        labelGroup.appendChild(bbBadge);
      }
    }
  }

  svg.appendChild(labelGroup);
}

function renderSouthIndianChart(svg, chart, houseMap, houseTargetMap, selectedHouse, planetRayFilter) {
  svg.innerHTML = "";

  const signCoordinates = {
    12: { col: 0, row: 0 },
    1:  { col: 1, row: 0 },
    2:  { col: 2, row: 0 },
    3:  { col: 3, row: 0 },
    4:  { col: 3, row: 1 },
    5:  { col: 3, row: 2 },
    6:  { col: 3, row: 3 },
    7:  { col: 2, row: 3 },
    8:  { col: 1, row: 3 },
    9:  { col: 0, row: 3 },
    10: { col: 0, row: 2 },
    11: { col: 0, row: 1 }
  };

  const cellSize = 125;
  const gridGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");

  const centerRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  centerRect.setAttribute("x", cellSize);
  centerRect.setAttribute("y", cellSize);
  centerRect.setAttribute("width", cellSize * 2);
  centerRect.setAttribute("height", cellSize * 2);
  centerRect.setAttribute("fill", "#090D17");
  centerRect.setAttribute("stroke", "#334155");
  centerRect.setAttribute("stroke-width", "1.5");
  gridGroup.appendChild(centerRect);

  const centerText = document.createElementNS("http://www.w3.org/2000/svg", "text");
  centerText.setAttribute("x", 250);
  centerText.setAttribute("y", 215);
  centerText.setAttribute("text-anchor", "middle");
  centerText.setAttribute("fill", "#F59E0B");
  centerText.setAttribute("font-family", "Cinzel");
  centerText.setAttribute("font-size", "14");
  centerText.setAttribute("font-weight", "bold");
  centerText.textContent = chart.name || "Vedic Chart";
  gridGroup.appendChild(centerText);

  const centerSub = document.createElementNS("http://www.w3.org/2000/svg", "text");
  centerSub.setAttribute("x", 250);
  centerSub.setAttribute("y", 238);
  centerSub.setAttribute("text-anchor", "middle");
  centerSub.setAttribute("fill", "#94A3B8");
  centerSub.setAttribute("font-size", "11");
  centerSub.textContent = `Lagna: ${SIGNS[chart.lagna.sign - 1].name} ${chart.lagna.degree.toFixed(1)}°`;
  gridGroup.appendChild(centerSub);

  const centerCreator = document.createElementNS("http://www.w3.org/2000/svg", "text");
  centerCreator.setAttribute("x", 250);
  centerCreator.setAttribute("y", 260);
  centerCreator.setAttribute("text-anchor", "middle");
  centerCreator.setAttribute("fill", "#FBBF24");
  centerCreator.setAttribute("font-size", "10");
  centerCreator.setAttribute("font-weight", "600");
  centerCreator.textContent = `Created by Raghav B Joshi`;
  gridGroup.appendChild(centerCreator);

  const centerRay = document.createElementNS("http://www.w3.org/2000/svg", "text");
  centerRay.setAttribute("x", 250);
  centerRay.setAttribute("y", 280);
  centerRay.setAttribute("text-anchor", "middle");
  centerRay.setAttribute("fill", "#38BDF8");
  centerRay.setAttribute("font-size", "9.5");
  centerRay.textContent = `South Indian Planetary Grid`;
  gridGroup.appendChild(centerRay);

  for (let s = 1; s <= 12; s++) {
    const coord = signCoordinates[s];
    const x = coord.col * cellSize;
    const y = coord.row * cellSize;
    const houseNum = getHouseFromSign(s, chart.lagna.sign);

    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", x);
    rect.setAttribute("y", y);
    rect.setAttribute("width", cellSize);
    rect.setAttribute("height", cellSize);

    let cls = "south-grid-box";
    if (houseNum === selectedHouse) cls += " selected";

    const rays = houseTargetMap[houseNum] || [];
    if (planetRayFilter !== "NONE" && rays.length > 0) {
      if (planetRayFilter === "ALL" || rays.some(r => r.planet === planetRayFilter)) {
        cls += " targeted";
      }
    }

    rect.setAttribute("class", cls);
    rect.addEventListener("click", () => selectHouse(houseNum));
    gridGroup.appendChild(rect);

    const sName = document.createElementNS("http://www.w3.org/2000/svg", "text");
    sName.setAttribute("x", x + 8);
    sName.setAttribute("y", y + 18);
    sName.setAttribute("fill", "#94A3B8");
    sName.setAttribute("font-size", "10");
    sName.setAttribute("font-weight", "600");
    sName.textContent = `${SIGNS[s - 1].name.substring(0, 3)} [H${houseNum}]`;
    gridGroup.appendChild(sName);

    if (s === chart.lagna.sign) {
      const ascBadge = document.createElementNS("http://www.w3.org/2000/svg", "text");
      ascBadge.setAttribute("x", x + cellSize - 8);
      ascBadge.setAttribute("y", y + 18);
      ascBadge.setAttribute("text-anchor", "end");
      ascBadge.setAttribute("fill", "#F59E0B");
      ascBadge.setAttribute("font-size", "10");
      ascBadge.setAttribute("font-weight", "bold");
      ascBadge.textContent = "ASC";
      gridGroup.appendChild(ascBadge);
    }

    const hData = houseMap[houseNum - 1];
    if (hData && hData.occupants.length > 0) {
      hData.occupants.forEach((p, idx) => {
        const pText = document.createElementNS("http://www.w3.org/2000/svg", "text");
        pText.setAttribute("x", x + 12);
        pText.setAttribute("y", y + 38 + (idx * 16));
        pText.setAttribute("fill", p.color || "#FBBF24");
        pText.setAttribute("font-family", "Cinzel");
        pText.setAttribute("font-size", "11");
        pText.setAttribute("font-weight", "bold");

        const retroMark = p.retrograde ? " ℞" : "";
        pText.textContent = `${p.symbol} ${p.degree.toFixed(0)}°${retroMark}`;
        gridGroup.appendChild(pText);
      });
    }
  }

  svg.appendChild(gridGroup);
}

function renderChart() {
  const svg = document.getElementById("kundali-svg");
  if (!svg) return;

  const houseMap = buildHouseMap(AppState.currentChart);
  const evaluation = evaluateBSPRules(AppState.currentChart);
  AppState.evaluatedRules = evaluation.evaluatedRules;

  if (AppState.chartView === "north") {
    renderNorthIndianChart(svg, AppState.currentChart, houseMap, evaluation.houseTargetMap, AppState.selectedHouse, AppState.selectedPlanetRay);
  } else {
    renderSouthIndianChart(svg, AppState.currentChart, houseMap, evaluation.houseTargetMap, AppState.selectedHouse, AppState.selectedPlanetRay);
  }

  updateInspectorCard(AppState.selectedHouse, houseMap, evaluation.houseTargetMap);
  updateMetricsBar();
  renderPlanetQuickBar();
}

// ==========================================================================
// 4. UI INTERACTIVE INSPECTOR & DASHBOARDS
// ==========================================================================

function updateInspectorCard(houseNum, houseMap, houseTargetMap) {
  const hData = houseMap[houseNum - 1];
  if (!hData) return;

  document.getElementById("inspector-house-title").textContent = `House ${houseNum} (${hData.name})`;
  document.getElementById("inspector-sign-badge").textContent = `${hData.signName} (${hData.sanskritSign}) • Sign ${hData.signNumber}`;
  document.getElementById("inspector-house-lord").textContent = `${hData.lord}`;
  document.getElementById("inspector-house-karaka").textContent = `${hData.karaka}`;

  const occContainer = document.getElementById("inspector-occupants");
  occContainer.innerHTML = "";
  if (hData.occupants.length === 0) {
    occContainer.innerHTML = `<span class="text-slate-500 italic">No direct occupants</span>`;
  } else {
    hData.occupants.forEach(p => {
      const pill = document.createElement("span");
      pill.className = "px-2 py-0.5 rounded text-xs font-semibold border flex items-center gap-1";
      pill.style.color = p.color;
      pill.style.borderColor = p.color + "55";
      pill.style.backgroundColor = p.color + "15";
      pill.textContent = `${p.name} ${p.degree.toFixed(1)}° ${p.retrograde ? '(℞)' : ''}`;
      occContainer.appendChild(pill);
    });
  }

  const rays = houseTargetMap[houseNum] || [];
  const rulesList = document.getElementById("inspector-bsp-list");
  const countBadge = document.getElementById("inspector-rules-count-badge");
  countBadge.textContent = `${rays.length} Rules Active`;

  rulesList.innerHTML = "";
  if (rays.length === 0) {
    rulesList.innerHTML = `<p class="text-slate-500 italic text-[11px]">No direct BSP ray targeting this bhava. Operates via standard Parashari karakatwas.</p>`;
  } else {
    rays.forEach(r => {
      const item = document.createElement("div");
      item.className = "p-2 rounded bg-slate-950/70 border border-slate-800 space-y-1";
      item.innerHTML = `
        <div class="flex items-center justify-between text-amber-300 font-semibold">
          <span>${r.ruleName}</span>
          <span class="text-[10px] text-slate-400">from House ${r.sourceHouse} (${r.planet})</span>
        </div>
        <p class="text-[10px] text-slate-300 leading-tight">${r.effects}</p>
      `;
      rulesList.appendChild(item);
    });
  }

  const synthesis = document.getElementById("inspector-house-synthesis");
  if (rays.length > 0) {
    synthesis.textContent = `House ${houseNum} receives active Bhrigu stimulation from ${rays.map(r => r.planet).join(", ")}. This house will act as a pivotal gateway for destiny unfolding, particularly regarding ${hData.theme}. Expect non-linear developments and significant breakthroughs during activation years.`;
  } else {
    synthesis.textContent = `House ${houseNum} maintains steady background karma. Its significations (${hData.theme}) flourish primarily through native's deliberate personal efforts without sudden disruptive BSP shocks.`;
  }
}

function selectHouse(h) {
  AppState.selectedHouse = h;
  renderChart();
}

function updateMetricsBar() {
  const chart = AppState.currentChart;
  document.getElementById("metric-native-name").textContent = chart.name || "Custom";
  
  const lagnaSignObj = SIGNS[chart.lagna.sign - 1];
  document.getElementById("metric-lagna").textContent = `${lagnaSignObj.name} (${lagnaSignObj.sanskrit}) ${chart.lagna.degree.toFixed(1)}°`;

  const moon = chart.planets.find(p => p.id === "Moon");
  if (moon) {
    const moonSignObj = SIGNS[moon.sign - 1];
    document.getElementById("metric-moon").textContent = `${moonSignObj.name} ${moon.degree.toFixed(1)}°`;
  }

  const rahu = chart.planets.find(p => p.id === "Rahu");
  if (rahu && moon) {
    const bb = calculateBhriguBindu(
      getAbsoluteLongitude(rahu.sign, rahu.degree),
      getAbsoluteLongitude(moon.sign, moon.degree),
      chart.lagna.sign
    );
    document.getElementById("metric-bb").textContent = `${bb.signName} ${bb.degree.toFixed(1)}° (House ${bb.house})`;
    document.getElementById("bb-summary-coords").textContent = `${bb.signName} ${bb.degree.toFixed(1)}°`;
    document.getElementById("bb-house-tag").textContent = `Active in House ${bb.house} (${HOUSES_INFO[bb.house - 1].name})`;
    document.getElementById("bb-nakshatra-tag").textContent = `${bb.nakshatra} (Pada ${bb.pada})`;
  }

  const firedRules = AppState.evaluatedRules.filter(r => r.fired);
  document.getElementById("metric-active-rules-count").textContent = firedRules.length;
}

function renderPlanetQuickBar() {
  const container = document.getElementById("planet-quick-bar");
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
    document.getElementById("select-planet-ray").value = "ALL";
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
      document.getElementById("select-planet-ray").value = p.id;
      renderChart();
    });
    container.appendChild(btn);
  });
}

// ==========================================================================
// 5. MARRIAGE & CAREER GUIDANCE ENGINE (JOB VS BUSINESS SPECIALLY HIGHLIGHTED)
// ==========================================================================

/**
 * Evaluates Job vs Business aptitude and Marital dynamics using Vedic & BSP canons
 */
function analyzeMarriageAndCareer(chart) {
  const lagnaSign = chart.lagna.sign;
  const houseMap = buildHouseMap(chart);
  const evaluation = evaluateBSPRules(chart);

  const getPlanet = id => chart.planets.find(p => p.id === id);
  const getHouseOf = id => {
    const p = getPlanet(id);
    return p ? getHouseFromSign(p.sign, lagnaSign) : null;
  };

  // 1. Scoring Factors for Career: Job vs Business
  let jobScore = 40; // Base baseline
  let bizScore = 40;

  const h3 = houseMap[2];  // Enterprise, sales, self-effort, courage
  const h6 = houseMap[5];  // Service, subordination, daily employment, obstacles
  const h7 = houseMap[6];  // Vyapar, public trade, direct commerce, clients
  const h10 = houseMap[9]; // Status, governance, karma
  const h11 = houseMap[10];// Labha, cash gains, networks

  const mercury = getPlanet("Mercury");
  const saturn = getPlanet("Saturn");
  const sun = getPlanet("Sun");
  const mars = getPlanet("Mars");
  const rahu = getPlanet("Rahu");
  const jupiter = getPlanet("Jupiter");
  const venus = getPlanet("Venus");

  const saturnHouse = getHouseOf("Saturn");
  const mercuryHouse = getHouseOf("Mercury");
  const sunHouse = getHouseOf("Sun");
  const rahuHouse = getHouseOf("Rahu");
  const marsHouse = getHouseOf("Mars");
  const jupHouse = getHouseOf("Jupiter");

  // A. Job Stimulators
  if (saturnHouse === 6 || saturnHouse === 10) jobScore += 18;
  if (h6.occupants.length > 0) jobScore += 12;
  if (sunHouse === 10 || sunHouse === 6) jobScore += 15; // Administrative authority, civil/corporate job
  if (h6.lord === "Saturn" || h6.lord === "Mars") jobScore += 8;
  if (saturn && saturn.sign === 7) jobScore += 10; // Exalted Saturn likes institutional order

  // B. Business Stimulators
  if (h7.occupants.length > 0) bizScore += 16;
  if (mercuryHouse === 1 || mercuryHouse === 7 || mercuryHouse === 10 || mercuryHouse === 4) bizScore += 16;
  if (mercury && (mercury.sign === 6 || mercury.sign === 3)) bizScore += 14; // Strong Mercury = Commerce
  if (rahuHouse === 7 || rahuHouse === 3 || rahuHouse === 10 || rahuHouse === 11) bizScore += 18; // Tech startup / unconventional enterprise
  if (marsHouse === 3 || marsHouse === 10) bizScore += 14; // High entrepreneurial risk appetite
  if (jupHouse === 11 || jupHouse === 4) bizScore += 12; // Massive gains via independent assets
  if (h3.occupants.length > 0) bizScore += 10; // Enterprise

  // BSP Rays impact on Career
  const h6Rays = evaluation.houseTargetMap[6] || [];
  const h7Rays = evaluation.houseTargetMap[7] || [];
  const h10Rays = evaluation.houseTargetMap[10] || [];

  if (h6Rays.length > 0) jobScore += h6Rays.length * 6;
  if (h7Rays.length > 0) bizScore += h7Rays.length * 8;
  if (h10Rays.some(r => r.planet === "Mercury" || r.planet === "Rahu")) bizScore += 12;
  if (h10Rays.some(r => r.planet === "Saturn" || r.planet === "Sun")) jobScore += 10;

  // Normalize scores to percentage sum = 100
  const totalCareer = jobScore + bizScore;
  const jobPercent = Math.round((jobScore / totalCareer) * 100);
  const bizPercent = 100 - jobPercent;

  // Determine Primary Career Verdict
  let careerVerdict = "";
  let careerIcon = "";
  let careerSummary = "";
  let careerAdvice = "";

  if (bizPercent >= 62) {
    careerVerdict = "INDEPENDENT BUSINESS / ENTREPRENEURSHIP";
    careerIcon = "🚀";
    careerSummary = `Your chart reveals strong astrological signatures for independent enterprise, commercial freedom, and autonomous risk-taking. The influence of House 7 (Vyapar) and strong commerce indicators (${mercury ? mercury.name : 'Mercury'}, ${h7.lord}) make structured corporate subordination feel restrictive.`;
    careerAdvice = `<strong>Clear Guidance:</strong> Pursue an independent venture, partnership, or proprietary enterprise. If currently in a salaried job, treat it as a strategic training ground to master operations before launching your own business after age 28-32.`;
  } else if (jobPercent >= 62) {
    careerVerdict = "STRUCTURED CORPORATE / EXECUTIVE JOB";
    careerIcon = "🏛️";
    careerSummary = `Your chart demonstrates formidable strength in House 6 (Service/Seva) and House 10 (Public Duty). Saturn and Sun command an organized, institutional hierarchy where you wield delegated authority with steady wealth accumulation and lower capital risk.`;
    careerAdvice = `<strong>Clear Guidance:</strong> A high-ranking job in a multinational corporation, civil services, banking, or structured institution will yield the greatest longevity and peace of mind. Avoid speculative sole-proprietor businesses with heavy inventory.`;
  } else {
    careerVerdict = "HYBRID STRATEGY: SERVICE FIRST, BUSINESS POST-AGE 32";
    careerIcon = "⚖️";
    careerSummary = `Your chart exhibits a balanced dual profile. You possess both the discipline for corporate service and the commercial acumen for trading. Sage Bhrigu recommends starting in structured employment to build financial capital and network, then pivoting to an independent enterprise during Jupiter/Saturn activation ages (32 to 36).`;
    careerAdvice = `<strong>Clear Guidance:</strong> Do not jump blindly into full-time business before age 32. Build domain mastery in a job first, and transition into consulting or business ownership once Saturn matures at age 36.`;
  }

  // Recommended Industries
  const industries = [];
  if (mercuryHouse === 10 || mercuryHouse === 4 || mercuryHouse === 11 || lagnaSign === 3 || lagnaSign === 6) {
    industries.push("Software, Tech Innovation, Digital Media & Commerce");
  }
  if (saturnHouse === 10 || saturnHouse === 3 || lagnaSign === 10 || lagnaSign === 11) {
    industries.push("Manufacturing, Heavy Industry, Logistics & Supply Chain");
  }
  if (sunHouse === 10 || sunHouse === 1 || lagnaSign === 5) {
    industries.push("Government Administration, Executive Leadership & Civil Policy");
  }
  if (marsHouse === 10 || marsHouse === 1 || lagnaSign === 1 || lagnaSign === 8) {
    industries.push("Real Estate, Construction, Defense & Medical Technology");
  }
  if (jupHouse === 11 || jupHouse === 9 || lagnaSign === 9 || lagnaSign === 12) {
    industries.push("Financial Advisory, Wealth Management & Higher Education");
  }
  if (industries.length === 0) {
    industries.push("Trade, Strategic Consulting, Public Relations & Modern Services");
  }

  // Partnership Suitability
  let partnershipGuidance = "";
  if (h7.occupants.some(p => p.id === "Saturn" || p.id === "Ketu" || p.id === "Mars")) {
    partnershipGuidance = "Solo ownership or strictly legal-contract partnerships recommended. Avoid informal partnership handshakes with close friends.";
  } else if (h7.occupants.some(p => p.id === "Jupiter" || p.id === "Venus" || p.id === "Mercury")) {
    partnershipGuidance = "Partnerships are highly auspicious and will multiply commercial turnover. Seek partners with strong financial or operational discipline.";
  } else {
    partnershipGuidance = "Partnerships are moderately favorable; ensure clear equity division and distinct role allocation.";
  }

  // 2. Marriage & Conjugal Analysis
  let marriageHarmony = 78;
  const venusHouse = getHouseOf("Venus");
  const marsHouseNum = getHouseOf("Mars");
  const h7Lord = h7.lord;

  // Manglik Check (Mars in 1, 4, 7, 8, 12)
  const isManglik = [1, 4, 7, 8, 12].includes(marsHouseNum);
  let manglikNote = isManglik
    ? "Mars occupies an emotional/kendric bhava; mutual patience, avoiding hasty fiery arguments, and kundali milan recommended."
    : "No major Kuja Dosha afflictions detected. Gentle emotional disposition in partnership.";

  if (venusHouse === 6) {
    marriageHarmony -= 8; // Venus in 6th test
  }
  if (h7.occupants.some(p => p.id === "Jupiter" || p.id === "Venus")) {
    marriageHarmony += 12;
  }
  if (h7.occupants.some(p => p.id === "Rahu" || p.id === "Ketu")) {
    marriageHarmony -= 6;
  }
  marriageHarmony = Math.max(50, Math.min(95, marriageHarmony));

  // Spousal Nature description
  const spousalTraits = {
    "Aries": "Dynamic, highly energetic, fiercely independent and ambitious.",
    "Taurus": "Grounded, financially prudent, elegant, lovers of aesthetics and stability.",
    "Gemini": "Witty, intellectually curious, expressive, adaptable and communicative.",
    "Cancer": "Deeply nurturing, emotionally intuitive, family-oriented and protective.",
    "Leo": "Noble, regal demeanor, high self-respect, born leader with magnanimous heart.",
    "Virgo": "Detail-oriented, analytical, health-conscious, diligent and organized.",
    "Libra": "Charming, diplomatic, justice-loving, highly cultured with artistic taste.",
    "Scorpio": "Intensely loyal, magnetic, perceptive, emotionally deep and private.",
    "Sagittarius": "Philosophical, adventurous, principled, candid and optimistic.",
    "Capricorn": "Pragmatic, hardworking, career-driven, structured and dependable.",
    "Aquarius": "Visionary, humanitarian, unorthodox, friendly and values intellectual freedom.",
    "Pisces": "Compassionate, spiritually inclined, imaginative, gentle and supportive."
  };

  const spousalDescription = spousalTraits[h7.signName] || "Balanced, devoted, and supportive life companion.";

  // Timing of Marriage window
  let marriageWindow = "Ages 25 - 28 (Venus/Mars Primary Dawn)";
  if (saturnHouse === 7 || h7Lord === "Saturn") {
    marriageWindow = "Ages 28 - 32 (Mature, Stable Marital Union)";
  } else if (jupHouse === 7 || h7.occupants.some(p => p.id === "Jupiter")) {
    marriageWindow = "Ages 24 - 27 (Early Divine Blessing)";
  }

  return {
    jobPercent,
    bizPercent,
    careerVerdict,
    careerIcon,
    careerSummary,
    careerAdvice,
    industries,
    partnershipGuidance,
    h6Summary: `${h6.signName} (Ruled by ${h6.lord})`,
    h7Summary: `${h7.signName} (Ruled by ${h7.lord})`,
    marriageHarmony,
    isManglik,
    manglikNote,
    spousalDescription,
    marriageWindow,
    h7Sign: `${h7.signName} (${h7.lord})`,
    venusStatus: venus ? `${SIGNS[venus.sign - 1].name} ${venus.degree.toFixed(1)}°` : "N/A"
  };
}

/**
 * Renders the specialized Marriage & Career Life Dashboard
 */
function renderMarriageCareerTab() {
  const chart = AppState.currentChart;
  const data = analyzeMarriageAndCareer(chart);

  // Update Career Verdict Elements
  document.getElementById("career-verdict-icon").textContent = data.careerIcon;
  document.getElementById("career-verdict-text").textContent = data.careerVerdict;
  document.getElementById("career-verdict-explanation").textContent = data.careerSummary;
  document.getElementById("career-h6-summary").textContent = data.h6Summary;
  document.getElementById("career-h7-summary").textContent = data.h7Summary;

  // Animated Meters
  document.getElementById("meter-job-bar").style.width = `${data.jobPercent}%`;
  document.getElementById("meter-job-percent").textContent = `${data.jobPercent}%`;
  document.getElementById("meter-biz-bar").style.width = `${data.bizPercent}%`;
  document.getElementById("meter-biz-percent").textContent = `${data.bizPercent}%`;

  document.getElementById("career-recommendation-box").innerHTML = data.careerAdvice;

  // Quadrants Content
  document.getElementById("guidance-job-points").innerHTML = `
    <div class="space-y-1">
      <p class="text-slate-300"><strong>Fit Score:</strong> <span class="text-indigo-300 font-bold">${data.jobPercent}%</span></p>
      <p class="text-slate-400">Suits institutional authority, regular cashflow, corporate hierarchy, and delegated leadership.</p>
      <p class="text-[11px] text-slate-300">Best in large organizations where your administrative acumen is rewarded without balance sheet stress.</p>
    </div>
  `;

  document.getElementById("guidance-biz-points").innerHTML = `
    <div class="space-y-1">
      <p class="text-slate-300"><strong>Fit Score:</strong> <span class="text-amber-300 font-bold">${data.bizPercent}%</span></p>
      <p class="text-slate-400">Favors autonomy, intellectual property, trading, consulting, and building scalable equity.</p>
      <p class="text-[11px] text-slate-300">Highest financial ceilings manifest when you own the direct client or contractual relationship.</p>
    </div>
  `;

  document.getElementById("guidance-industry-points").innerHTML = `
    <ul class="list-disc list-inside space-y-1 text-emerald-300/90">
      ${data.industries.map(ind => `<li>${ind}</li>`).join("")}
    </ul>
  `;

  document.getElementById("guidance-partnership-points").innerHTML = `
    <p class="text-slate-300 leading-relaxed">${data.partnershipGuidance}</p>
    <div class="mt-2 text-[10px] bg-slate-950 p-2 rounded border border-slate-800 text-rose-300">
      Always register clear written partnership deeds; never rely on oral trust during major transits.
    </div>
  `;

  // Career Milestone Timeline Rows
  const milestones = [
    { age: 28, planet: "Mars", theme: "Courage, First Major Independent Project or Executive Jump" },
    { age: 32, planet: "Jupiter / Mercury", theme: "Commercial Expansion, Intellectual Eminence, Trading Breakthrough" },
    { age: 36, planet: "Saturn", theme: "Karmic Consolidation, Massive Permanent Authority or Venture Maturity" },
    { age: 42, planet: "Saturn / Rahu", theme: "Second Career Elevation, Global Reach, Industry Authority" }
  ];

  document.getElementById("career-milestone-rows").innerHTML = milestones.map(m => `
    <div class="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
      <div class="flex items-center gap-2.5">
        <span class="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center font-cinzel font-bold text-xs">${m.age}</span>
        <div>
          <span class="font-bold text-slate-200">${m.planet} Cycle</span>
          <p class="text-[11px] text-slate-400">${m.theme}</p>
        </div>
      </div>
      <span class="text-[10px] text-indigo-300 uppercase tracking-wider font-semibold">Active Age</span>
    </div>
  `).join("");

  // Career Remedies List
  document.getElementById("career-remedies-list").innerHTML = `
    <div class="space-y-2">
      <div class="p-2 rounded bg-slate-900/60 border border-slate-800">
        <strong class="text-amber-300 block">Surya Arghya for Leadership:</strong>
        Offer water in a copper vessel to the rising Sun daily to strengthen 10th house authority and public standing.
      </div>
      <div class="p-2 rounded bg-slate-900/60 border border-slate-800">
        <strong class="text-emerald-300 block">Mercury Trade Alignment:</strong>
        Feed green fodder to cows or support underprivileged students with books on Wednesdays to enhance commerce.
      </div>
      <div class="p-2 rounded bg-slate-900/60 border border-slate-800">
        <strong class="text-indigo-300 block">Saturn Labor Honor:</strong>
        Treat subordinates and service personnel with dignity; never delay salary payments to protect Karma Bhava.
      </div>
    </div>
  `;

  // Update Marriage Elements
  document.getElementById("marriage-harmony-badge").textContent = `${data.marriageHarmony}% Conjugal Resonance`;
  document.getElementById("marriage-h7-sign").textContent = data.h7Sign;
  document.getElementById("marriage-venus-status").textContent = data.venusStatus;
  document.getElementById("spousal-nature-text").textContent = `Your 7th house (Kalatra Bhava) indicates: ${data.spousalDescription} Spousal support acts as a stabilizing anchor for native's worldly luck.`;
  document.getElementById("marriage-timing-window").textContent = data.marriageWindow;
  document.getElementById("marriage-manglik-status").textContent = data.isManglik ? "Kuja Factor Present" : "Harmonious / Non-Afflicting";
  document.getElementById("marriage-manglik-status").className = data.isManglik ? "font-bold text-amber-400" : "font-bold text-emerald-400";
  document.getElementById("marriage-manglik-note").textContent = data.manglikNote;

  // Marriage Remedies
  document.getElementById("marriage-remedies-list").innerHTML = `
    <div class="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
      <strong class="text-rose-300 block font-cinzel">Shukra & Lakshmi Sadhana:</strong>
      Light a pure ghee diya on Friday evenings and chant the Mahalakshmi Ashtakam to preserve sweetness and affection in matrimonial bond.
    </div>
    <div class="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
      <strong class="text-amber-300 block font-cinzel">Silver Vessel Water Cure:</strong>
      Drink water from a silver vessel or donate white rice/curd on Mondays to stabilize Moon-Venus domestic tides.
    </div>
    <div class="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
      <strong class="text-indigo-300 block font-cinzel">Patience during Mars/Rahu Transits:</strong>
      Refrain from reactive confrontations during peak emotional transits; practice thoughtful active listening with spouse.
    </div>
    <div class="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
      <strong class="text-emerald-300 block font-cinzel">Spousal Joint Philanthropy:</strong>
      Engage in joint charity or feeding hungry creatures as a couple once a month to dissolve shared karmic blockages.
    </div>
  `;

  // Apply Sub-View Toggling
  applyMarriageCareerSubView(AppState.marriageCareerSubView);
}

/**
 * Toggles visibility between Career, Marriage, or Dual Overview
 */
function applyMarriageCareerSubView(mode) {
  AppState.marriageCareerSubView = mode;

  const careerSec = document.getElementById("section-career-guidance");
  const marriageSec = document.getElementById("section-marriage-guidance");

  document.querySelectorAll(".subpill-btn").forEach(btn => btn.classList.remove("active"));

  if (mode === "career") {
    document.getElementById("subpill-career").classList.add("active");
    careerSec.classList.remove("hidden");
    marriageSec.classList.add("hidden");
  } else if (mode === "marriage") {
    document.getElementById("subpill-marriage").classList.add("active");
    careerSec.classList.add("hidden");
    marriageSec.classList.remove("hidden");
  } else {
    document.getElementById("subpill-both").classList.add("active");
    careerSec.classList.remove("hidden");
    marriageSec.classList.remove("hidden");
  }
}

// ==========================================================================
// 6. TAB 3: BSP PREDICTIONS DASHBOARD GENERATOR
// ==========================================================================

function renderPredictionsTab() {
  const chart = AppState.currentChart;
  const houseMap = buildHouseMap(chart);
  const evaluation = evaluateBSPRules(chart);

  const alertBox = document.getElementById("convergence-alert-box");
  const doubleTransitRule = evaluation.evaluatedRules.find(r => r.rule.id === "BSP-28" && r.fired);

  if (doubleTransitRule) {
    alertBox.classList.remove("hidden");
    alertBox.innerHTML = `
      <div class="flex items-center gap-2">
        <span class="w-3 h-3 rounded-full bg-amber-400 animate-ping"></span>
        <span class="font-cinzel font-bold text-amber-300 text-sm">Sacred BSP Double Confluence Activated!</span>
      </div>
      <p class="text-xs text-slate-200 leading-relaxed">${doubleTransitRule.notes}</p>
      <div class="text-[11px] text-amber-200/90 bg-amber-950/60 p-2.5 rounded-lg border border-amber-500/30">
        <strong>Predictive Result:</strong> When Jupiter expands and Saturn contracts the same house simultaneously, destiny seals an inescapable outcome (e.g. permanent career appointment, marriage, or landmark property milestone).
      </div>
    `;
  } else {
    alertBox.classList.add("hidden");
  }

  const grid = document.getElementById("houses-matrix-grid");
  grid.innerHTML = "";

  houseMap.forEach(h => {
    const card = document.createElement("div");
    card.className = "bg-vedic-card rounded-xl border border-vedic-border p-4 hover:border-amber-500/40 transition cursor-pointer shadow-md space-y-2";
    card.addEventListener("click", () => {
      selectHouse(h.houseNumber);
      switchTab("chart");
    });

    const rays = evaluation.houseTargetMap[h.houseNumber] || [];
    const occBadges = h.occupants.map(o => `<span class="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-amber-300">${o.symbol}</span>`).join(" ");

    card.innerHTML = `
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="w-6 h-6 rounded-md bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold text-xs">H${h.houseNumber}</span>
          <span class="font-cinzel font-bold text-slate-200 text-xs">${h.name}</span>
        </div>
        <span class="text-[10px] text-slate-400">${h.signName}</span>
      </div>
      <p class="text-[11px] text-slate-400 line-clamp-1">${h.theme}</p>
      <div class="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[10px]">
        <div class="flex items-center gap-1">${occBadges || '<span class="text-slate-500">Empty</span>'}</div>
        <span class="${rays.length > 0 ? 'text-amber-400 font-semibold' : 'text-slate-500'}">${rays.length} BSP Rays</span>
      </div>
    `;
    grid.appendChild(card);
  });

  const vectorList = document.getElementById("planetary-vector-list");
  vectorList.innerHTML = "";

  chart.planets.forEach(p => {
    const srcHouse = getHouseFromSign(p.sign, chart.lagna.sign);
    const applicableRules = evaluation.evaluatedRules.filter(r => r.rule.planet === p.id && r.fired);

    const card = document.createElement("div");
    card.className = "bg-slate-900/70 rounded-xl border border-slate-800 p-3.5 space-y-2";
    card.innerHTML = `
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-full" style="background-color: ${p.color}"></span>
          <span class="font-bold font-cinzel text-slate-200">${p.name}</span>
          <span class="text-[10px] text-slate-400">in House ${srcHouse} (${SIGNS[p.sign - 1].name})</span>
        </div>
        <span class="text-[10px] font-mono text-amber-300">${p.degree.toFixed(1)}° ${p.retrograde ? '℞' : ''}</span>
      </div>
      <div class="space-y-1.5">
        ${applicableRules.map(r => `
          <div class="text-[11px] bg-slate-950 p-2 rounded border border-slate-800/80">
            <div class="text-amber-300 font-semibold flex items-center justify-between">
              <span>${r.rule.name}</span>
              <span class="text-[10px] text-slate-400">Targets H${r.targetHouses.join(", H")}</span>
            </div>
            <p class="text-slate-300 text-[10px] mt-0.5">${r.rule.summary}</p>
          </div>
        `).join("")}
      </div>
    `;
    vectorList.appendChild(card);
  });
}

// ==========================================================================
// 7. TAB 4: AGE TIMELINE GENERATOR
// ==========================================================================

function renderTimelineTab() {
  const currentAge = AppState.selectedAge;

  document.getElementById("timeline-current-age-label").textContent = `Age ${currentAge}`;
  document.getElementById("timeline-age-slider").value = currentAge;

  const focusedCard = document.getElementById("focused-age-card");
  const matchingRules = BSP_RULES.filter(r => r.triggerAges && r.triggerAges.includes(currentAge));

  let planetPills = "";
  matchingRules.forEach(r => {
    planetPills += `<span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs">${r.planet} (${r.ruleNumber})</span> `;
  });

  focusedCard.innerHTML = `
    <div class="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-800">
      <div>
        <span class="text-[10px] uppercase font-bold text-amber-400 tracking-wider">Detailed Chronological Analysis</span>
        <h3 class="font-cinzel text-xl font-bold text-slate-100">Milestone Assessment: Year ${currentAge}</h3>
      </div>
      <div class="flex items-center gap-1.5">${planetPills || '<span class="text-xs text-slate-400">Standard Transit Phase</span>'}</div>
    </div>

    ${matchingRules.length > 0 ? `
      <div class="space-y-3 text-xs">
        ${matchingRules.map(r => `
          <div class="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
            <div class="flex items-center justify-between text-amber-300 font-bold">
              <span>${r.name}</span>
              <span class="text-[10px] text-slate-400 italic font-normal">${r.sanskrit}</span>
            </div>
            <p class="text-slate-300 leading-relaxed">${r.deepExplanation}</p>
            <div class="mt-2 pt-2 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
              <div class="text-emerald-300">
                <span class="font-bold block text-slate-400 text-[10px]">Predicted Manifestation:</span>
                ${r.effects}
              </div>
              <div class="text-amber-200">
                <span class="font-bold block text-slate-400 text-[10px]">Sage Bhrigu's Remedy:</span>
                ${r.remedies}
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    ` : `
      <p class="text-xs text-slate-300 leading-relaxed">
        Age ${currentAge} represents an accumulative consolidation phase without sudden shockwave BSP trigger years. Events unfold in accordance with current Dasha lords and slow Gochar transits over the natal Lagna and Moon.
      </p>
    `}
  `;

  const fullList = document.getElementById("timeline-full-list");
  fullList.innerHTML = "";

  const milestoneAges = [16, 18, 21, 22, 24, 25, 27, 28, 32, 34, 36, 40, 42, 45, 48, 54, 60, 72];

  milestoneAges.forEach(age => {
    const rulesAtAge = BSP_RULES.filter(r => r.triggerAges && r.triggerAges.includes(age));
    const isSelected = age === currentAge;

    const row = document.createElement("div");
    row.className = `p-3 rounded-xl border transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
      isSelected
        ? "bg-amber-500/15 border-amber-500/60 shadow-md"
        : "bg-vedic-card border-slate-800 hover:border-slate-700"
    }`;
    row.addEventListener("click", () => {
      AppState.selectedAge = age;
      renderTimelineTab();
    });

    row.innerHTML = `
      <div class="flex items-center gap-3">
        <span class="w-10 h-10 rounded-lg ${isSelected ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-amber-300'} flex items-center justify-center font-bold font-cinzel text-sm">
          ${age}
        </span>
        <div>
          <h4 class="font-bold text-xs text-slate-100 flex items-center gap-2">
            <span>Age ${age} Milestones</span>
            ${rulesAtAge.map(r => `<span class="px-1.5 py-0.2 rounded text-[10px] bg-slate-800 text-amber-300">${r.planet}</span>`).join("")}
          </h4>
          <p class="text-[11px] text-slate-400">${rulesAtAge.map(r => r.name).join(" • ")}</p>
        </div>
      </div>
      <button class="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 self-end sm:self-auto">Inspect</button>
    `;
    fullList.appendChild(row);
  });
}

// ==========================================================================
// 8. TAB 5: RULE EXPLORER (30 CODIFIED RULES)
// ==========================================================================

function renderRuleExplorer() {
  const container = document.getElementById("rules-library-grid");
  const filter = AppState.filterRulePlanet || "ALL";
  const search = (AppState.searchRuleQuery || "").toLowerCase();

  container.innerHTML = "";

  const filtered = BSP_RULES.filter(r => {
    const matchesFilter =
      filter === "ALL" ||
      r.planet === filter ||
      (filter === "Convergence" && (r.category === "Convergence" || r.planet === "Multi"));

    const matchesSearch =
      !search ||
      r.name.toLowerCase().includes(search) ||
      r.summary.toLowerCase().includes(search) ||
      r.planet.toLowerCase().includes(search) ||
      r.sanskrit.toLowerCase().includes(search);

    return matchesFilter && matchesSearch;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="col-span-2 text-center py-12 text-slate-500 text-sm">No rules match your search criteria.</div>`;
    return;
  }

  filtered.forEach(rule => {
    const activeEval = AppState.evaluatedRules.find(er => er.rule.id === rule.id && er.fired);

    const card = document.createElement("div");
    card.className = "bg-vedic-card rounded-2xl border border-vedic-border p-5 shadow-lg space-y-3 relative overflow-hidden flex flex-col justify-between";

    card.innerHTML = `
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-bold uppercase tracking-wider text-amber-400 font-cinzel">Rule ${rule.ruleNumber} • ${rule.category}</span>
          <span class="px-2 py-0.5 rounded text-[10px] font-semibold ${
            activeEval
              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
              : "bg-slate-800 text-slate-400 border border-slate-700"
          }">
            ${activeEval ? `Active in Chart (Targets H${activeEval.targetHouses.join(", H")})` : 'Standby'}
          </span>
        </div>

        <h3 class="font-cinzel text-sm sm:text-base font-bold text-slate-100">${rule.name}</h3>
        <p class="text-[11px] text-amber-200/80 italic font-serif">${rule.sanskrit}</p>
        <p class="text-xs text-slate-300 leading-relaxed">${rule.deepExplanation}</p>
      </div>

      <div class="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
        <div class="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
          <span class="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Manifested Result:</span>
          <span class="text-slate-300 text-[11px]">${rule.effects}</span>
        </div>

        <div class="flex items-center justify-between text-[11px] text-slate-400 pt-1">
          <span>Planet: <strong class="text-amber-300">${rule.planet}</strong></span>
          <span>Trigger Ages: <strong class="text-indigo-300">${rule.triggerAges ? rule.triggerAges.join(", ") : "N/A"}</strong></span>
        </div>
      </div>
    `;

    container.appendChild(card);
  });
}

// ==========================================================================
// 9. TAB 6: CHART BUILDER & SANDBOX
// ==========================================================================

function renderChartEditor() {
  const chart = AppState.currentChart;

  document.getElementById("input-native-name").value = chart.name || "";
  document.getElementById("input-lagna-degree").value = chart.lagna.degree.toFixed(2);

  const lagnaSelect = document.getElementById("input-lagna-sign");
  lagnaSelect.innerHTML = "";
  SIGNS.forEach(s => {
    const opt = document.createElement("option");
    opt.value = s.id;
    opt.textContent = `${s.id}. ${s.name} (${s.sanskrit})`;
    if (s.id === chart.lagna.sign) opt.selected = true;
    lagnaSelect.appendChild(opt);
  });

  const tbody = document.getElementById("planetary-input-rows");
  tbody.innerHTML = "";

  chart.planets.forEach(p => {
    const tr = document.createElement("tr");
    tr.className = "hover:bg-slate-800/30";

    const hNum = getHouseFromSign(p.sign, chart.lagna.sign);

    tr.innerHTML = `
      <td class="p-3 font-semibold text-slate-200 flex items-center gap-2">
        <span class="w-2.5 h-2.5 rounded-full" style="background-color: ${p.color}"></span>
        <span>${p.name} (${p.symbol})</span>
      </td>
      <td class="p-3">
        <select data-planet="${p.id}" class="planet-sign-input bg-slate-900 border border-slate-700 text-xs rounded px-2 py-1 text-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-500">
          ${SIGNS.map(s => `<option value="${s.id}" ${s.id === p.sign ? 'selected' : ''}>${s.id}. ${s.name}</option>`).join("")}
        </select>
      </td>
      <td class="p-3">
        <input type="number" data-planet="${p.id}" min="0" max="29.99" step="0.01" value="${p.degree.toFixed(2)}" class="planet-deg-input w-24 bg-slate-900 border border-slate-700 text-xs rounded px-2 py-1 text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500">
      </td>
      <td class="p-3">
        <input type="checkbox" data-planet="${p.id}" ${p.retrograde ? 'checked' : ''} ${p.id === 'Sun' || p.id === 'Moon' ? 'disabled' : ''} class="planet-retro-input rounded text-amber-500 focus:ring-amber-500 cursor-pointer">
      </td>
      <td class="p-3 font-bold text-indigo-300">
        House ${hNum}
      </td>
    `;
    tbody.appendChild(tr);
  });

  renderSavedChartsList();
}

function renderSavedChartsList() {
  const container = document.getElementById("saved-charts-list");
  if (!container) return;

  const raw = localStorage.getItem("bsp_saved_charts");
  AppState.savedCharts = raw ? JSON.parse(raw) : [];

  container.innerHTML = "";
  if (AppState.savedCharts.length === 0) {
    container.innerHTML = `<span class="text-slate-500 italic">No user-saved charts yet. Click "Apply to Chart" to save current profile.</span>`;
    return;
  }

  AppState.savedCharts.forEach(sc => {
    const chip = document.createElement("button");
    chip.className = "px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-300 border border-slate-700 flex items-center gap-2";
    chip.innerHTML = `
      <span>${sc.name}</span>
      <span class="text-[10px] text-slate-400">(${SIGNS[sc.lagna.sign - 1].name})</span>
    `;
    chip.addEventListener("click", () => {
      AppState.currentChart = JSON.parse(JSON.stringify(sc));
      renderChart();
      renderChartEditor();
    });
    container.appendChild(chip);
  });
}

function saveCurrentChartToStorage() {
  const name = document.getElementById("input-native-name").value || "Custom Native";
  const lagnaSign = parseInt(document.getElementById("input-lagna-sign").value, 10);
  const lagnaDegree = parseFloat(document.getElementById("input-lagna-degree").value) || 0;

  const updatedPlanets = [];
  document.querySelectorAll(".planet-sign-input").forEach(sel => {
    const pId = sel.getAttribute("data-planet");
    const sign = parseInt(sel.value, 10);
    const degInput = document.querySelector(`.planet-deg-input[data-planet="${pId}"]`);
    const degree = parseFloat(degInput.value) || 0;
    const retroInput = document.querySelector(`.planet-retro-input[data-planet="${pId}"]`);
    const retrograde = retroInput ? retroInput.checked : false;

    const basePlanet = PLANETS.find(p => p.id === pId);
    updatedPlanets.push({
      id: pId,
      name: basePlanet ? basePlanet.name : pId,
      symbol: basePlanet ? basePlanet.symbol : pId.substring(0, 2),
      color: basePlanet ? basePlanet.color : "#F59E0B",
      sign: sign,
      degree: degree,
      retrograde: retrograde
    });
  });

  const chartObj = {
    name: name,
    bio: "User custom configured Kundali",
    lagna: { sign: lagnaSign, degree: lagnaDegree },
    planets: updatedPlanets
  };

  AppState.currentChart = chartObj;

  let saved = AppState.savedCharts.filter(c => c.name !== name);
  saved.push(chartObj);
  localStorage.setItem("bsp_saved_charts", JSON.stringify(saved));
  AppState.savedCharts = saved;

  renderChart();
  renderChartEditor();
  alert(`Chart "${name}" updated and applied successfully!`);
}

// ==========================================================================
// 10. EXPORT & PRINTABLE REPORT GENERATOR
// ==========================================================================

function generatePrintableReport() {
  const chart = AppState.currentChart;
  const evaluation = evaluateBSPRules(chart);
  const careerData = analyzeMarriageAndCareer(chart);
  const container = document.getElementById("printable-report");

  const rahu = chart.planets.find(p => p.id === "Rahu");
  const moon = chart.planets.find(p => p.id === "Moon");
  const bb = (rahu && moon) ? calculateBhriguBindu(
    getAbsoluteLongitude(rahu.sign, rahu.degree),
    getAbsoluteLongitude(moon.sign, moon.degree),
    chart.lagna.sign
  ) : null;

  container.innerHTML = `
    <div class="max-w-4xl mx-auto space-y-6">
      <div class="border-b-2 border-slate-900 pb-4 flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold font-serif">BHRIGU SARAL PADDHATI (BSP) REPORT</h1>
          <p class="text-sm text-slate-600">Sage Bhrigu's Simplified Vedic Predictive Matrix</p>
          <p class="text-xs font-semibold text-amber-700 mt-0.5">Created & Formulated by Raghav B Joshi</p>
        </div>
        <div class="text-right text-xs">
          <p><strong>Native:</strong> ${chart.name}</p>
          <p><strong>Lagna:</strong> ${SIGNS[chart.lagna.sign - 1].name} (${chart.lagna.degree.toFixed(1)}°)</p>
          ${bb ? `<p><strong>Bhrigu Bindu:</strong> ${bb.signName} ${bb.degree.toFixed(1)}° (House ${bb.house})</p>` : ''}
        </div>
      </div>

      <!-- Specialized Marriage & Career Summary -->
      <div class="p-4 border border-slate-400 rounded bg-slate-50 space-y-2 text-xs">
        <h2 class="text-sm font-bold font-serif text-slate-900 uppercase">Marriage & Career Guidance Summary</h2>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <p><strong>Career Verdict:</strong> ${careerData.careerVerdict}</p>
            <p><strong>Job vs. Business:</strong> Job: ${careerData.jobPercent}% | Business: ${careerData.bizPercent}%</p>
            <p><strong>Partnership Guidance:</strong> ${careerData.partnershipGuidance}</p>
          </div>
          <div>
            <p><strong>Marital Resonance:</strong> ${careerData.marriageHarmony}%</p>
            <p><strong>7th Bhava (Spouse):</strong> ${careerData.h7Sign}</p>
            <p><strong>Marriage Timing Window:</strong> ${careerData.marriageWindow}</p>
          </div>
        </div>
      </div>

      <div class="space-y-2">
        <h2 class="text-lg font-bold font-serif border-b pb-1">1. Planetary Placements</h2>
        <table class="w-full text-xs border border-slate-300">
          <thead class="bg-slate-100">
            <tr>
              <th class="p-2 border">Graha</th>
              <th class="p-2 border">Sign</th>
              <th class="p-2 border">Degree</th>
              <th class="p-2 border">House</th>
              <th class="p-2 border">Retrograde</th>
            </tr>
          </thead>
          <tbody>
            ${chart.planets.map(p => `
              <tr>
                <td class="p-2 border font-bold">${p.name}</td>
                <td class="p-2 border">${SIGNS[p.sign - 1].name}</td>
                <td class="p-2 border">${p.degree.toFixed(2)}°</td>
                <td class="p-2 border">House ${getHouseFromSign(p.sign, chart.lagna.sign)}</td>
                <td class="p-2 border">${p.retrograde ? 'Yes (℞)' : 'Direct'}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      <div class="space-y-2 print-page-break">
        <h2 class="text-lg font-bold font-serif border-b pb-1">2. Active Bhrigu Saral Paddhati (BSP) Rules</h2>
        <div class="space-y-3 text-xs">
          ${evaluation.evaluatedRules.filter(r => r.fired).map(r => `
            <div class="border p-3 rounded">
              <div class="flex justify-between font-bold text-sm">
                <span>${r.rule.name}</span>
                <span>Targets House(s): ${r.targetHouses.join(", ")}</span>
              </div>
              <p class="text-slate-600 italic my-1">${r.rule.sanskrit}</p>
              <p class="mt-1">${r.rule.summary}</p>
              <p class="mt-1 text-slate-800"><strong>Effect:</strong> ${r.rule.effects}</p>
              <p class="mt-1 text-slate-800"><strong>Remedy:</strong> ${r.rule.remedies}</p>
            </div>
          `).join("")}
        </div>
      </div>
    </div>
  `;

  window.print();
}

// ==========================================================================
// 11. TAB NAVIGATION & INITIALIZATION
// ==========================================================================

function switchTab(tabId) {
  AppState.activeTab = tabId;

  document.querySelectorAll(".tab-btn").forEach(btn => {
    if (btn.getAttribute("data-tab") === tabId) {
      btn.classList.add("active");
    } else {
      btn.classList.remove("active");
    }
  });

  document.querySelectorAll(".tab-pane").forEach(pane => {
    pane.classList.add("hidden");
    pane.classList.remove("active");
  });

  const activePane = document.getElementById(`view-${tabId}`);
  if (activePane) {
    activePane.classList.remove("hidden");
    activePane.classList.add("active");
  }

  // Render tab specific data
  if (tabId === "chart") renderChart();
  if (tabId === "marriage-career") renderMarriageCareerTab();
  if (tabId === "predictions") renderPredictionsTab();
  if (tabId === "timeline") renderTimelineTab();
  if (tabId === "rules") renderRuleExplorer();
  if (tabId === "editor") renderChartEditor();
}

function initializeApp() {
  // Tab Switchers
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      switchTab(btn.getAttribute("data-tab"));
    });
  });

  // Dedicated Quick Pill to Marriage & Career
  const quickPill = document.getElementById("quick-pill-marriage-career");
  if (quickPill) {
    quickPill.addEventListener("click", () => {
      switchTab("marriage-career");
    });
  }

  // Marriage & Career Sub-Pill Controls
  const subCareer = document.getElementById("subpill-career");
  const subMarriage = document.getElementById("subpill-marriage");
  const subBoth = document.getElementById("subpill-both");

  if (subCareer) subCareer.addEventListener("click", () => applyMarriageCareerSubView("career"));
  if (subMarriage) subMarriage.addEventListener("click", () => applyMarriageCareerSubView("marriage"));
  if (subBoth) subBoth.addEventListener("click", () => applyMarriageCareerSubView("both"));

  // Preset Chart Selector
  const presetSelector = document.getElementById("preset-selector");
  presetSelector.addEventListener("change", e => {
    const key = e.target.value;
    if (PRESET_CHARTS[key]) {
      AppState.currentChart = JSON.parse(JSON.stringify(PRESET_CHARTS[key]));
      renderChart();
      if (AppState.activeTab === "marriage-career") renderMarriageCareerTab();
      if (AppState.activeTab === "predictions") renderPredictionsTab();
      if (AppState.activeTab === "timeline") renderTimelineTab();
      if (AppState.activeTab === "rules") renderRuleExplorer();
      if (AppState.activeTab === "editor") renderChartEditor();
    }
  });

  // North / South Indian Toggle
  document.getElementById("toggle-north").addEventListener("click", () => {
    AppState.chartView = "north";
    document.getElementById("toggle-north").className = "px-2.5 py-1 text-xs rounded font-medium bg-amber-500/20 text-amber-300 transition";
    document.getElementById("toggle-south").className = "px-2.5 py-1 text-xs rounded font-medium text-slate-400 hover:text-slate-200 transition";
    document.getElementById("chart-style-badge").textContent = "North Style";
    renderChart();
  });

  document.getElementById("toggle-south").addEventListener("click", () => {
    AppState.chartView = "south";
    document.getElementById("toggle-south").className = "px-2.5 py-1 text-xs rounded font-medium bg-amber-500/20 text-amber-300 transition";
    document.getElementById("toggle-north").className = "px-2.5 py-1 text-xs rounded font-medium text-slate-400 hover:text-slate-200 transition";
    document.getElementById("chart-style-badge").textContent = "South Style";
    renderChart();
  });

  // Ray Filter Dropdown
  document.getElementById("select-planet-ray").addEventListener("change", e => {
    AppState.selectedPlanetRay = e.target.value;
    renderChart();
  });

  // Edit Button in Header
  document.getElementById("btn-open-editor").addEventListener("click", () => {
    switchTab("editor");
  });

  // Print Report Button
  document.getElementById("btn-print-report").addEventListener("click", () => {
    generatePrintableReport();
  });

  // Timeline Slider & Age Chips
  const slider = document.getElementById("timeline-age-slider");
  slider.addEventListener("input", e => {
    AppState.selectedAge = parseInt(e.target.value, 10);
    renderTimelineTab();
  });

  document.querySelectorAll(".age-chip").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".age-chip").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      AppState.selectedAge = parseInt(btn.getAttribute("data-age"), 10);
      renderTimelineTab();
    });
  });

  // Rule Explorer Search & Filter
  const searchInput = document.getElementById("rule-search-input");
  searchInput.addEventListener("input", e => {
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

  // Chart Builder Action Buttons
  document.getElementById("btn-save-chart").addEventListener("click", saveCurrentChartToStorage);

  document.getElementById("btn-reset-form").addEventListener("click", () => {
    AppState.currentChart = JSON.parse(JSON.stringify(PRESET_CHARTS["classic-bhrigu"]));
    renderChart();
    renderChartEditor();
    if (AppState.activeTab === "marriage-career") renderMarriageCareerTab();
  });

  document.getElementById("btn-export-json").addEventListener("click", () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(AppState.currentChart, null, 2));
    const dlAnchor = document.createElement("a");
    dlAnchor.setAttribute("href", dataStr);
    dlAnchor.setAttribute("download", `${AppState.currentChart.name || 'bsp_chart'}.json`);
    dlAnchor.click();
  });

  // Initial Chart Render
  renderChart();
}

window.addEventListener("DOMContentLoaded", initializeApp);