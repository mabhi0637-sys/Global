// 1. INTRO NAME ANIMATION
const fullName = "ABHISHEK MISHRA";
let idx = 0;
const nameEl = document.getElementById("animated-name");

function typeIntro() {
  if (idx < fullName.length) {
    nameEl.textContent += fullName[idx++];
    setTimeout(typeIntro, 110);
  }
}
typeIntro();

setTimeout(() => {
  document.getElementById("intro-screen").classList.remove("active");
  document.getElementById("login-screen").classList.add("active");
}, 3200);

// 2. ADMIN LOGIN -> SUCCESS
document.getElementById("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = document.getElementById("admin-name").value.trim().toLowerCase();
  const pass = document.getElementById("admin-pass").value.trim();
  const status = document.getElementById("login-status");

  if ((user === "abhishek mishra" || user === "admin") && pass === "abhishek123") {
    status.className = "status-msg status-success";
    status.textContent = "✓ SUCCESS! Welcome Boss Abhishek Mishra...";
    setTimeout(() => {
      document.getElementById("login-screen").classList.remove("active");
      document.getElementById("dashboard").classList.add("active");
      initMap();
    }, 1100);
  } else {
    status.className = "status-msg status-error";
    status.textContent = "✕ Invalid Admin Name or Password!";
  }
});

// 3. GLOBAL LIVE FLIGHT MAP & SEARCH
let map, markersLayer, liveActive = true;
let currentLat = 26.7606, currentLon = 83.3732; // Default Gorakhpur / North India
let loadedPlanes = [];
let moveTimer = null;

const AIRLINES = {
  IGO: "IndiGo Airlines (India)", AIC: "Air India", SEJ: "SpiceJet", AKJ: "Akasa Air",
  VTI: "Vistara", UAE: "Emirates (UAE)", QTR: "Qatar Airways", ETD: "Etihad Airways",
  BAW: "British Airways (UK)", DLH: "Lufthansa (Germany)", SIA: "Singapore Airlines",
  AAL: "American Airlines (USA)", DAL: "Delta Air Lines", UAL: "United Airlines",
  THY: "Turkish Airlines", CPA: "Cathay Pacific", ANA: "All Nippon Airways",
  AFR: "Air France", KLM: "KLM Royal Dutch", FDB: "flydubai", AXB: "Air India Express",
  BBC: "Biman Bangladesh", NIA: "Nepal Airlines", Buddha: "Buddha Air"
};

function getAirlineName(callsign, extra) {
  if (extra) return extra;
  const prefix = (callsign || "").trim().slice(0, 3).toUpperCase();
  return AIRLINES[prefix] || "Commercial / Private Aircraft";
}

function initMap() {
  map = L.map("map").setView([currentLat, currentLon], 6);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);
  fetchFlightsForArea(currentLat, currentLon);

  map.on("moveend", () => {
    const c = map.getCenter();
    currentLat = c.lat;
    currentLon = c.lng;
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      if (liveActive) fetchFlightsForArea(currentLat, currentLon);
    }, 800);
  });

  setInterval(() => {
    if (liveActive) fetchFlightsForArea(currentLat, currentLon);
  }, 15000);
}

async function fetchJsonFast(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(id);
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    clearTimeout(id);
    return null;
  }
}

function normalizeAdsbList(acList) {
  return (acList || [])
    .filter(p => typeof p.lat === "number" && typeof p.lon === "number")
    .map(p => ({
      hex: (p.hex || "N/A").toUpperCase(),
      callsign: (p.flight || p.r || p.hex || "UNKNOWN").trim(),
      owner: p.ownOp || "",
      lat: p.lat,
      lon: p.lon,
      speedKmh: p.gs ? Math.round(p.gs * 1.852) : 0,
      speedKt: p.gs ? Math.round(p.gs) : 0,
      altText: p.alt_baro === "ground" ? "On Ground" : `${p.alt_baro || 0} ft`,
      type: p.t || p.desc || "",
      reg: p.r || "",
      track: p.track || 0,
      squawk: p.squawk || "N/A"
    }));
}

function normalizeOpenSkyList(states) {
  return (states || [])
    .filter(s => typeof s[5] === "number" && typeof s[6] === "number")
    .map(s => ({
      hex: (s[0] || "N/A").toUpperCase(),
      callsign: (s[1] || s[0] || "UNKNOWN").trim(),
      owner: s[2] ? `Country: ${s[2]}` : "",
      lon: s[5],
      lat: s[6],
      speedKmh: s[9] ? Math.round(s[9] * 3.6) : 0,
      speedKt: s[9] ? Math.round(s[9] * 1.94384) : 0,
      altText: s[8] ? "On Ground" : `${Math.round((s[7] || 0) * 3.28084)} ft`,
      type: "",
      reg: "",
      track: s[10] || 0,
      squawk: s[14] || "N/A"
    }));
}

async function fetchFlightsForArea(lat, lon) {
  const pill = document.getElementById("flight-count");
  pill.textContent = "Scanning live sky...";

  const latStr = lat.toFixed(2);
  const lonStr = lon.toFixed(2);
  const adsbUrl = `https://api.adsb.lol/v2/point/${latStr}/${lonStr}/250`;
  const airplanesUrl = `https://api.airplanes.live/v2/point/${latStr}/${lonStr}/250`;
  const openSkyUrl = `https://opensky-network.org/api/states/all?lamin=${(lat - 5).toFixed(2)}&lomin=${(lon - 5).toFixed(2)}&lamax=${(lat + 5).toFixed(2)}&lomax=${(lon + 5).toFixed(2)}`;

  // 1. Try ADSB.lol direct
  let d1 = await fetchJsonFast(adsbUrl);
  if (d1 && Array.isArray(d1.ac) && d1.ac.length > 0) {
    loadedPlanes = normalizeAdsbList(d1.ac);
    renderPlanes(loadedPlanes, false);
    return;
  }

  // 2. Try OpenSky Bounding Box direct
  let d2 = await fetchJsonFast(openSkyUrl);
  if (d2 && Array.isArray(d2.states) && d2.states.length > 0) {
    loadedPlanes = normalizeOpenSkyList(d2.states);
    renderPlanes(loadedPlanes, false);
    return;
  }

  // 3. Try CORS-bridged ADSB.lol
  let d3 = await fetchJsonFast(`https://api.allorigins.win/raw?url=${encodeURIComponent(adsbUrl)}`);
  if (d3 && Array.isArray(d3.ac) && d3.ac.length > 0) {
    loadedPlanes = normalizeAdsbList(d3.ac);
    renderPlanes(loadedPlanes, false);
    return;
  }

  // 4. Try CORS-bridged Airplanes.live
  let d4 = await fetchJsonFast(`https://corsproxy.io/?${encodeURIComponent(airplanesUrl)}`);
  if (d4 && Array.isArray(d4.ac) && d4.ac.length > 0) {
    loadedPlanes = normalizeAdsbList(d4.ac);
    renderPlanes(loadedPlanes, false);
    return;
  }

  pill.textContent = "🛫 Live Aeroplanes in this zone: 0 (Zoom out or search another city)";
}

function renderPlanes(planes, zoomToFirst) {
  if (!map || !markersLayer) return;
  markersLayer.clearLayers();
  document.getElementById("flight-count").textContent = `🛫 Live Aeroplanes Found: ${planes.length}`;

  planes.slice(0, 250).forEach((p, i) => {
    const icon = L.divIcon({
      className: "plane-marker",
      html: `<div style="transform:rotate(${p.track}deg);font-size:22px;line-height:24px;text-align:center;filter:drop-shadow(0 0 6px #00f2fe);">✈️</div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    const marker = L.marker([p.lat, p.lon], { icon }).addTo(markersLayer);
    marker.on("click", () => showFlightDetail(p));

    if (zoomToFirst && i === 0) {
      map.setView([p.lat, p.lon], 8);
      showFlightDetail(p);
    }
  });
}

async function showFlightDetail(p) {
  document.getElementById("f-callsign").textContent = p.callsign;
  document.getElementById("f-owner").textContent = `Kon Hai: ${getAirlineName(p.callsign, p.owner)}`;
  document.getElementById("f-speed").textContent = `${p.speedKmh} km/h (${p.speedKt} kt)`;
  document.getElementById("f-alt").textContent = p.altText;
  document.getElementById("f-type").textContent = p.type || "Fetching model...";
  document.getElementById("f-reg").textContent = p.reg ? `${p.reg} / ${p.hex}` : p.hex;
  document.getElementById("f-track").textContent = `${Math.round(p.track)}°`;
  document.getElementById("f-squawk").textContent = p.squawk;
  document.getElementById("f-coords").textContent = `Lat: ${p.lat.toFixed(4)}, Lon: ${p.lon.toFixed(4)}`;

  document.getElementById("flight-panel").classList.remove("hidden");

  if (!p.type || !p.owner) {
    const info = await fetchJsonFast(`https://hexdb.io/api/v1/aircraft/${p.hex.toLowerCase()}`, 4000);
    if (info) {
      if (info.Type) document.getElementById("f-type").textContent = info.Type;
      if (info.Registration) document.getElementById("f-reg").textContent = `${info.Registration} / ${p.hex}`;
      if (info.RegisteredOwners) document.getElementById("f-owner").textContent = `Kon Hai: ${info.RegisteredOwners}`;
    } else if (!p.type) {
      document.getElementById("f-type").textContent = "Jet / Commercial";
    }
  }
}

// GLOBAL SEARCH (FLIGHT CALLSIGN OR ANY PLACE ON EARTH)
async function handleGlobalSearch() {
  const q = document.getElementById("global-search").value.trim();
  if (!q) return;
  const upperQ = q.toUpperCase();
  const pill = document.getElementById("flight-count");
  pill.textContent = `Searching "${q}" globally...`;

  // 1. Check already loaded planes by callsign
  const localMatch = loadedPlanes.find(p => p.callsign.toUpperCase().includes(upperQ));
  if (localMatch && upperQ.length >= 3) {
    map.setView([localMatch.lat, localMatch.lon], 8);
    showFlightDetail(localMatch);
    return;
  }

  // 2. Check global callsign API (if looks like flight code e.g. IGO123, AIC, UAE)
  if (/^[A-Z]{2,3}\d*/i.test(upperQ) && upperQ.length <= 8) {
    const csUrl = `https://api.adsb.lol/v2/callsign/${encodeURIComponent(upperQ)}`;
    let csData = await fetchJsonFast(csUrl) ||
                 await fetchJsonFast(`https://api.allorigins.win/raw?url=${encodeURIComponent(csUrl)}`);
    if (csData && Array.isArray(csData.ac) && csData.ac.length > 0) {
      loadedPlanes = normalizeAdsbList(csData.ac);
      renderPlanes(loadedPlanes, true);
      return;
    }
  }

  // 3. Otherwise geocode City / Country / Airport globally & fetch flights there
  const geo = await fetchJsonFast(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
  if (geo && geo.length > 0) {
    currentLat = parseFloat(geo[0].lat);
    currentLon = parseFloat(geo[0].lon);
    map.setView([currentLat, currentLon], 7);
    await fetchFlightsForArea(currentLat, currentLon);
  } else {
    pill.textContent = `No location or flight found for "${q}"`;
  }
}

document.getElementById("search-btn").addEventListener("click", handleGlobalSearch);
document.getElementById("global-search").addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleGlobalSearch();
});

document.getElementById("close-panel").addEventListener("click", () => {
  document.getElementById("flight-panel").classList.add("hidden");
});

document.getElementById("live-toggle").addEventListener("click", (e) => {
  liveActive = !liveActive;
  e.target.textContent = liveActive ? "● LIVE: ON" : "○ LIVE: PAUSED";
  e.target.style.color = liveActive ? "#22c55e" : "#94a3b8";
});

// 4. DIRECT ONLINE BOOKING SYSTEM
const modal = document.getElementById("booking-modal");
document.getElementById("open-booking").addEventListener("click", () => modal.classList.remove("hidden"));
document.getElementById("book-this-flight").addEventListener("click", () => {
  const flightCode = document.getElementById("f-callsign").textContent;
  document.getElementById("b-from").value = `Flight ${flightCode}`;
  modal.classList.remove("hidden");
});
document.getElementById("close-booking").addEventListener("click", () => modal.classList.add("hidden"));

document.getElementById("booking-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const from = document.getElementById("b-from").value.trim();
  const to = document.getElementById("b-to").value.trim();
  const date = document.getElementById("b-date").value;
  const cls = document.getElementById("b-class").value;
  const name = document.getElementById("b-passenger").value.trim();
  const pnr = "AM" + Math.floor(100000 + Math.random() * 900000);

  const ticket = document.getElementById("ticket-result");
  ticket.classList.remove("hidden");
  ticket.innerHTML = `
    <strong>✓ E-TICKET CONFIRMED (PNR: ${pnr})</strong><br/>
    Passenger: <b>${name}</b> | Class: <b>${cls}</b><br/>
    Route: <b>${from} ➔ ${to}</b> | Date: <b>${date}</b><br/>
    Booked by Admin: <b>ABHISHEK MISHRA</b>
  `;

  document.getElementById("link-google").href = `https://www.google.com/travel/flights?q=Flights%20to%20${encodeURIComponent(to)}%20from%20${encodeURIComponent(from)}`;
});
