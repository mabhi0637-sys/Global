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
let map, markersLayer, currentLat = 28.6139, currentLon = 77.2090, liveActive = true, refreshTimer;

const AIRLINES = {
  IGO: "IndiGo Airlines (India)", AIC: "Air India", SEJ: "SpiceJet", AKJ: "Akasa Air",
  VTI: "Vistara", UAE: "Emirates (UAE)", QTR: "Qatar Airways", ETD: "Etihad Airways",
  BAW: "British Airways (UK)", DLH: "Lufthansa (Germany)", SIA: "Singapore Airlines",
  AAL: "American Airlines (USA)", DAL: "Delta Air Lines", UAL: "United Airlines",
  THY: "Turkish Airlines", CPA: "Cathay Pacific", ANA: "All Nippon Airways"
};

function getAirlineName(callsign, ownOp) {
  if (ownOp) return ownOp;
  const prefix = (callsign || "").trim().slice(0, 3).toUpperCase();
  return AIRLINES[prefix] || "Commercial / Private Operator";
}

function initMap() {
  map = L.map("map").setView([currentLat, currentLon], 6);
  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    attribution: "&copy; OpenStreetMap & CARTO"
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);
  fetchFlightsByPoint(currentLat, currentLon);

  map.on("moveend", () => {
    const c = map.getCenter();
    currentLat = c.lat;
    currentLon = c.lng;
    if (liveActive) fetchFlightsByPoint(currentLat, currentLon);
  });

  refreshTimer = setInterval(() => {
    if (liveActive) fetchFlightsByPoint(currentLat, currentLon);
  }, 12000);
}

async function fetchWithFallback(path) {
  const endpoints = [
    `https://api.airplanes.live/v2/${path}`,
    `https://api.adsb.lol/v2/${path}`
  ];
  for (const url of endpoints) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch (_) {}
  }
  return { ac: [] };
}

async function fetchFlightsByPoint(lat, lon) {
  document.getElementById("flight-count").textContent = "Scanning live radar...";
  const data = await fetchWithFallback(`point/${lat.toFixed(3)}/${lon.toFixed(3)}/250`);
  renderPlanes(data.ac || [], false);
}

function renderPlanes(planes, zoomToFirst) {
  markersLayer.clearLayers();
  const valid = planes.filter(p => p.lat && p.lon);
  document.getElementById("flight-count").textContent = `🛫 Live Aeroplanes Found: ${valid.length}`;

  valid.forEach((p, i) => {
    const rot = p.track || 0;
    const icon = L.divIcon({
      className: "plane-marker",
      html: `<div style="transform:rotate(${rot}deg);font-size:20px;filter:drop-shadow(0 0 4px #00f2fe);">✈️</div>`,
      iconSize: [24, 24]
    });

    const marker = L.marker([p.lat, p.lon], { icon }).addTo(markersLayer);
    marker.on("click", () => showFlightDetail(p));
    if (zoomToFirst && i === 0) {
      map.setView([p.lat, p.lon], 8);
      showFlightDetail(p);
    }
  });
}

function showFlightDetail(p) {
  const callsign = (p.flight || p.r || p.hex || "UNKNOWN").trim();
  const speedKmh = p.gs ? Math.round(p.gs * 1.852) : 0;
  const altFt = p.alt_baro === "ground" ? "On Ground" : `${p.alt_baro || 0} ft`;

  document.getElementById("f-callsign").textContent = callsign;
  document.getElementById("f-owner").textContent = `Kon Hai: ${getAirlineName(callsign, p.ownOp)}`;
  document.getElementById("f-speed").textContent = `${speedKmh} km/h (${Math.round(p.gs || 0)} kt)`;
  document.getElementById("f-alt").textContent = altFt;
  document.getElementById("f-type").textContent = p.t || p.desc || "Jet Aircraft";
  document.getElementById("f-reg").textContent = `${p.r || "N/A"} / ${p.hex || ""}`;
  document.getElementById("f-track").textContent = `${Math.round(p.track || 0)}°`;
  document.getElementById("f-squawk").textContent = p.squawk || "N/A";
  document.getElementById("f-coords").textContent = `Lat: ${p.lat.toFixed(4)}, Lon: ${p.lon.toFixed(4)}`;

  document.getElementById("flight-panel").classList.remove("hidden");
}

// GLOBAL SEARCH (FLIGHT CALLSIGN OR ANY PLACE ON EARTH)
async function handleGlobalSearch() {
  const q = document.getElementById("global-search").value.trim();
  if (!q) return;
  document.getElementById("flight-count").textContent = `Searching "${q}" globally...`;

  // 1. Try direct flight callsign search globally
  const flightData = await fetchWithFallback(`callsign/${encodeURIComponent(q.toUpperCase())}`);
  if (flightData.ac && flightData.ac.length > 0) {
    renderPlanes(flightData.ac, true);
    return;
  }

  // 2. Otherwise search global location (City / Country / Airport)
  try {
    const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
    const geo = await geoRes.json();
    if (geo && geo.length > 0) {
      currentLat = parseFloat(geo[0].lat);
      currentLon = parseFloat(geo[0].lon);
      map.setView([currentLat, currentLon], 7);
      fetchFlightsByPoint(currentLat, currentLon);
    } else {
      document.getElementById("flight-count").textContent = `No flight or location found for "${q}"`;
    }
  } catch (_) {
    document.getElementById("flight-count").textContent = "Search error, try again!";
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
