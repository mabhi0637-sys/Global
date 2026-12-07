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
let allGlobalPlanes = [];

const AIRLINES = {
  IGO: "IndiGo Airlines (India)", AIC: "Air India", SEJ: "SpiceJet", AKJ: "Akasa Air",
  VTI: "Vistara", UAE: "Emirates (UAE)", QTR: "Qatar Airways", ETD: "Etihad Airways",
  BAW: "British Airways (UK)", DLH: "Lufthansa (Germany)", SIA: "Singapore Airlines",
  AAL: "American Airlines (USA)", DAL: "Delta Air Lines", UAL: "United Airlines",
  THY: "Turkish Airlines", CPA: "Cathay Pacific", ANA: "All Nippon Airways",
  AFR: "Air France", KLM: "KLM Royal Dutch", FDB: "flydubai", AXB: "Air India Express"
};

function getAirlineName(callsign, country) {
  const prefix = (callsign || "").trim().slice(0, 3).toUpperCase();
  return AIRLINES[prefix] || `Registered in ${country || "International"}`;
}

function initMap() {
  map = L.map("map").setView([25.5, 81.0], 5);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);
  fetchGlobalFlights();

  map.on("moveend", () => renderVisiblePlanes());

  setInterval(() => {
    if (liveActive) fetchGlobalFlights();
  }, 15000);
}

async function fetchGlobalFlights() {
  const pill = document.getElementById("flight-count");
  pill.textContent = "Scanning global live radar...";
  try {
    const res = await fetch("https://opensky-network.org/api/states/all");
    if (!res.ok) throw new Error("API limit");
    const data = await res.json();
    if (data && Array.isArray(data.states)) {
      allGlobalPlanes = data.states
        .filter(s => s[5] !== null && s[6] !== null)
        .map(s => ({
          hex: s[0] || "N/A",
          callsign: (s[1] || s[0] || "UNKNOWN").trim(),
          country: s[2] || "Unknown",
          lon: s[5],
          lat: s[6],
          altMeters: s[7],
          onGround: s[8],
          velMs: s[9],
          track: s[10] || 0,
          squawk: s[14] || "N/A"
        }));
      renderVisiblePlanes();
    }
  } catch (err) {
    pill.textContent = "Radar refreshing... (Wait 10s)";
  }
}

function renderVisiblePlanes() {
  if (!map || !markersLayer) return;
  markersLayer.clearLayers();
  const bounds = map.getBounds();

  const inView = allGlobalPlanes.filter(p =>
    bounds.contains([p.lat, p.lon])
  );

  // Max 250 planes on screen at once for smooth speed
  const toDraw = inView.slice(0, 250);
  document.getElementById("flight-count").textContent =
    `🛫 Screen: ${toDraw.length} | Global Live: ${allGlobalPlanes.length}`;

  toDraw.forEach(p => {
    const icon = L.divIcon({
      className: "plane-marker",
      html: `<div style="transform:rotate(${p.track}deg);font-size:20px;filter:drop-shadow(0 0 4px #00f2fe);">✈️</div>`,
      iconSize: [24, 24]
    });
    const marker = L.marker([p.lat, p.lon], { icon }).addTo(markersLayer);
    marker.on("click", () => showFlightDetail(p));
  });
}

async function showFlightDetail(p) {
  const speedKmh = p.velMs ? Math.round(p.velMs * 3.6) : 0;
  const speedKt = p.velMs ? Math.round(p.velMs * 1.94384) : 0;
  const altFt = p.onGround ? "On Ground" : `${Math.round((p.altMeters || 0) * 3.28084)} ft`;

  document.getElementById("f-callsign").textContent = p.callsign;
  document.getElementById("f-owner").textContent = `Kon Hai: ${getAirlineName(p.callsign, p.country)}`;
  document.getElementById("f-speed").textContent = `${speedKmh} km/h (${speedKt} kt)`;
  document.getElementById("f-alt").textContent = altFt;
  document.getElementById("f-type").textContent = "Loading model...";
  document.getElementById("f-reg").textContent = p.hex.toUpperCase();
  document.getElementById("f-track").textContent = `${Math.round(p.track)}°`;
  document.getElementById("f-squawk").textContent = p.squawk;
  document.getElementById("f-coords").textContent = `Lat: ${p.lat.toFixed(4)}, Lon: ${p.lon.toFixed(4)}`;

  document.getElementById("flight-panel").classList.remove("hidden");

  // Fetch exact aircraft model & owner from ICAO24 hex
  try {
    const res = await fetch(`https://hexdb.io/api/v1/aircraft/${p.hex}`);
    if (res.ok) {
      const info = await res.json();
      if (info.Type) document.getElementById("f-type").textContent = info.Type;
      if (info.Registration) document.getElementById("f-reg").textContent = `${info.Registration} / ${p.hex.toUpperCase()}`;
      if (info.RegisteredOwners) document.getElementById("f-owner").textContent = `Kon Hai: ${info.RegisteredOwners}`;
    } else {
      document.getElementById("f-type").textContent = "Commercial Aircraft";
    }
  } catch (_) {
    document.getElementById("f-type").textContent = "Commercial Aircraft";
  }
}

// GLOBAL SEARCH (FLIGHT CALLSIGN OR ANY PLACE ON EARTH)
async function handleGlobalSearch() {
  const q = document.getElementById("global-search").value.trim();
  if (!q) return;
  const upperQ = q.toUpperCase();
  const pill = document.getElementById("flight-count");

  // 1. Search exact or matching Flight Callsign / Hex globally
  const matchedPlane = allGlobalPlanes.find(p =>
    p.callsign.toUpperCase().includes(upperQ) || p.hex.toUpperCase() === upperQ
  );

  if (matchedPlane && upperQ.length >= 3) {
    map.setView([matchedPlane.lat, matchedPlane.lon], 8);
    renderVisiblePlanes();
    showFlightDetail(matchedPlane);
    return;
  }

  // 2. Otherwise search any City / Country / Airport globally
  pill.textContent = `Searching "${q}" on map...`;
  try {
    const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
    const geo = await geoRes.json();
    if (geo && geo.length > 0) {
      const lat = parseFloat(geo[0].lat);
      const lon = parseFloat(geo[0].lon);
      map.setView([lat, lon], 7);
      renderVisiblePlanes();
    } else {
      pill.textContent = `Nothing found for "${q}"`;
    }
  } catch (_) {
    pill.textContent = "Search error, try again!";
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
