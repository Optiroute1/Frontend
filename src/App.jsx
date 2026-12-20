import React, { useEffect, useRef, useState } from "react";

const demoCities = ["Patna", "Kolkata", "Varanasi"];

function MapPanel({ cities, showRoute }) {
  const mapRef = useRef(null);
  const mapObj = useRef(null);
  const markers = useRef([]);
  const line = useRef(null);
  const directionsRenderer = useRef(null);
  const routePolylines = useRef([]);

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  const [mapStatus, setMapStatus] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
const mapWrapRef = useRef(null);

const toggleFullscreen = async () => {
  if (!document.fullscreenElement) {
    await mapWrapRef.current?.requestFullscreen();
  } else {
    await document.exitFullscreen();
  }
};

useEffect(() => {
  const handleFullscreenChange = () => {
    setIsFullscreen(!!document.fullscreenElement);

    if (mapObj.current) {
      window.google?.maps?.event.trigger(mapObj.current, "resize");
    }
  };

  document.addEventListener("fullscreenchange", handleFullscreenChange);

  return () => {
    document.removeEventListener("fullscreenchange", handleFullscreenChange);
  };
}, []);

  // Load Google Maps
  useEffect(() => {
    const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

    if (!key) {
      setMapError("Google Maps API key is missing.");
      return;
    }

    function initMap() {
      if (!mapRef.current || !window.google?.maps) return;

      mapObj.current = new window.google.maps.Map(mapRef.current, {
        center: { lat: 25.5941, lng: 85.1376 },
        zoom: 5,
        styles: [
          {
            elementType: "geometry",
            stylers: [{ color: "#111827" }]
          },
          {
            elementType: "labels.text.fill",
            stylers: [{ color: "#9ca3af" }]
          },
          {
            featureType: "road",
            elementType: "geometry",
            stylers: [{ color: "#273449" }]
          },
          {
            featureType: "water",
            elementType: "geometry",
            stylers: [{ color: "#080f1c" }]
          }
        ],
        disableDefaultUI: true,
        zoomControl: true
      });

      setMapReady(true);
    }

    if (window.google?.maps) {
      initMap();
      return;
    }

    const script = document.createElement("script");
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${key}`;
    script.async = true;
    script.onload = initMap;
    script.onerror = () =>
      setMapError("Google Maps failed to load. Check your API key.");

    document.head.appendChild(script);

    return () => {
      // Keep the script available for other MapPanel instances.
    };
  }, []);

  // Find city coordinates using Google Geocoding API v4
  useEffect(() => {
    if (!mapReady || !window.google?.maps) return;

    let cancelled = false;

    async function drawRoute() {
      markers.current.forEach(marker => marker.setMap(null));
      markers.current = [];

     routePolylines.current.forEach(polyline => {
  polyline.setMap(null);
});

routePolylines.current = [];

      const validCities = cities
        .map(city => city.trim())
        .filter(Boolean);

      if (!showRoute || validCities.length === 0) {
        setMapStatus("");
        return;
      }

      setMapStatus("Finding your destinations...");
      setMapError("");

      try {
        const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

        const results = await Promise.all(
          validCities.map(async city => {
            const address = encodeURIComponent(city + ", India");

            const response = await fetch(
              `https://geocode.googleapis.com/v4/geocode/address/${address}`,
              {
                headers: {
                  "X-Goog-Api-Key": key
                }
              }
            );

            if (!response.ok) {
              const errorData = await response.json().catch(() => ({}));
              throw new Error(
                errorData.error?.message ||
                `Geocoding failed for ${city} (${response.status})`
              );
            }

            const data = await response.json();

            if (!data.results?.length) {
              throw new Error(`Location not found: ${city}`);
            }

            const location = data.results[0].location;

            return {
              city,
              position: {
                lat: location.latitude,
                lng: location.longitude
              }
            };
          })
        );

        if (cancelled) return;

        const bounds = new window.google.maps.LatLngBounds();
        const points = [];

        results.forEach((result, index) => {
          const position = result.position;

          points.push(position);
          bounds.extend(position);

          const marker = new window.google.maps.Marker({
            map: mapObj.current,
            position,
            title: result.city,
            label: String(index + 1)
          });

          markers.current.push(marker);
        });

        mapObj.current.fitBounds(bounds);

        
if (points.length > 1) {
  setMapStatus("Calculating road route...");

  const { Route } =
    await window.google.maps.importLibrary("routes");

  const { routes } = await Route.computeRoutes({
    origin: new window.google.maps.LatLng(
      points[0].lat,
      points[0].lng
    ),
    destination: new window.google.maps.LatLng(
      points[points.length - 1].lat,
      points[points.length - 1].lng
    ),
    intermediates: points.slice(1, -1).map(point => ({
      location: new window.google.maps.LatLng(
        point.lat,
        point.lng
      ),
      via: false
    })),
    travelMode: "DRIVING",
    fields: ["path"]
  });

  if (!routes || routes.length === 0) {
    throw new Error("No driving route found.");
  }

  routePolylines.current = routes[0].createPolylines();

  routePolylines.current.forEach(polyline => {
    polyline.setMap(mapObj.current);
  });

  setMapStatus("Actual road route displayed!");
}
          

      

}catch (error) {
        if (cancelled) return;

        console.error("Route error:", error);
        setMapStatus("");
        setMapError(error.message);
      }
    }

    drawRoute();

    return () => {
      cancelled = true;
    };
  }, [cities, showRoute, mapReady]);

  return (
  <div
    ref={mapWrapRef}
    className={`map-wrap ${isFullscreen ? "map-fullscreen" : ""}`}
  >
    <button
      className="fullscreen-btn"
      onClick={toggleFullscreen}
      title={isFullscreen ? "Exit fullscreen" : "View fullscreen"}
    >
      {isFullscreen ? "✕ Exit Fullscreen" : "⛶ Fullscreen"}
    </button>

    <div ref={mapRef} className="map-canvas" />

      {mapError && (
        <div className="map-placeholder">
          <div className="map-grid" />
          <div className="map-message">
            <span className="map-pin">!</span>
            <b>Map Error</b>
            <p>{mapError}</p>
          </div>
        </div>
      )}

      {!mapError && !mapReady && (
        <div className="map-loading">Loading map...</div>
      )}

      {mapStatus && (
        <div className="map-loading">
          {mapStatus}
        </div>
      )}
    </div>
  );
}



function Navbar({ page, setPage }) {
  const [profile, setProfile] = useState(false);

  const profileOptions = [
    { label: "My Profile", icon: "👤", action: "profile" },
    { label: "Edit Profile", icon: "✏️", action: "edit-profile" },
    { label: "Settings", icon: "⚙️", action: "settings" },
    { label: "Notifications", icon: "🔔", action: "notifications" },
    { label: "Privacy & Security", icon: "🔒", action: "privacy" },
  ];

  return (
    <header className="nav">
      <button className="brand" onClick={() => setPage("home")}>
        <span className="brand-mark">O</span>
        <span>Opti<span>Route</span></span>
      </button>

      <nav>
        <button className={page === "home" ? "active" : ""} onClick={() => setPage("home")}>Home</button>
        <button className={page === "workspace" ? "active" : ""} onClick={() => setPage("workspace")}>Workspace</button>
        <button className={page === "developers" ? "active" : ""} onClick={() => setPage("developers")}>Developers</button>
        <button className={page === "contact" ? "active" : ""} onClick={() => setPage("contact")}>Contact Us</button>
      </nav>

      <div className="profile-area">
        <button
          className="avatar"
          onClick={() => setProfile(!profile)}
          aria-label="Open profile menu"
        >
          <span>U</span>
        </button>

        {profile && (
          <div className="dropdown">
            <div className="profile-heading">
              <div className="avatar">U</div>
              <div>
                <b>My Account</b>
                <small>Account options</small>
              </div>
            </div>

            <div className="dropdown-divider"></div>

            {profileOptions.map((option) => (
              <button
                key={option.action}
                onClick={() => {
                  setPage(option.action);
                  setProfile(false);
                }}
              >
                <span>{option.icon}</span>
                {option.label}
              </button>
            ))}

            <div className="dropdown-divider"></div>

            <button
              className="logout-option"
              onClick={() => {
                alert("Logout will be connected by the authentication team.");
                setProfile(false);
              }}
            >
              <span>↪</span>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}


function Home({start}) {
 return <><section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="pulse"/> INTELLIGENT ROUTE PLANNING</div><h1>Every destination.<br/><em>One smarter route.</em></h1><p>Plan multi-city journeys with intelligent optimization. Spend less time planning and more time moving.</p><button className="primary" onClick={start}>Start planning <span>→</span></button><div className="hero-stats"><div><b>01</b><small>Enter destinations</small></div><div><b>02</b><small>Optimize your route</small></div><div><b>03</b><small>Explore the journey</small></div></div></div><div className="hero-map"><MapPanel cities={demoCities} showRoute={true}/><div className="map-tag"><span className="pulse"/> ROUTE NETWORK <b>DEMO</b></div></div></section><section className="about"><div><div className="eyebrow">WHY OPTIROUTE</div><h2>Complex journeys,<br/>made <em>simple.</em></h2></div><p>OptiRoute helps plan efficient journeys across multiple cities. Add your destinations, visualize them on a map and explore an optimized visit order powered by route-planning algorithms.</p></section><footer>© 2026 OptiRoute <span>Intelligent mobility, made simpler.</span></footer></>;
}

function CitySearch({ value, onChange, placeholder }) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const query = value.trim();

    if (query.length < 3) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setLoading(true);

        const url =
          `https://photon.komoot.io/api/?q=${encodeURIComponent(query + ", India")}&limit=5&lang=en`;

        const response = await fetch(url);
        if (!response.ok) throw new Error("Search failed");

        const data = await response.json();

        const results = (data.features || []).filter(
          item => item.properties?.country === "India"
        );

        setSuggestions(results);
      } catch (error) {
        console.error("City search error:", error);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [value]);

  return (
    <div className="city-search">
      <input
        className="text-input"
        placeholder={placeholder}
        value={value}
          onKeyDown={e => {
    if (e.key === "Enter") {
      e.preventDefault();
      setSuggestions([]);
    }
  }}
        onChange={e => {
          onChange(e.target.value);
          setSuggestions([]);
        }}
      />

      {loading && <small>Searching locations...</small>}

      {suggestions.length > 0 && (
        <div className="city-suggestions">
          {suggestions.map((item, index) => {
            const place = item.properties;
            const name = [
              place.name,
              place.state,
              place.country
            ].filter(Boolean).join(", ");

            return (
              <button
                type="button"
                key={`${place.osm_id}-${index}`}
                onClick={() => {
                  onChange(name);
                  setSuggestions([]);
                }}
              >
                {name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Workspace() {
 const [count,setCount] = useState(3);
 const [cities,setCities] = useState(["Patna","Kolkata","Varanasi"]);
 const [submitted,setSubmitted] = useState(false);
 const updateCount = n => { const value=Math.max(2,Math.min(12,Number(n)||2)); setCount(value); setCities(old=>Array.from({length:value},(_,i)=>old[i]||"")); setSubmitted(false); };
 const updateCity = (i,value) => setCities(old=>old.map((c,j)=>j===i?value:c));
 const valid =
  cities.every(c => c.trim()) &&
  new Set(cities.map(c => c.trim().toLowerCase())).size === cities.length;
 return <main className="workspace"><div className="page-heading"><div><div className="eyebrow">ROUTE WORKSPACE / PLANNER</div><h1>Build your <em>journey.</em></h1><p>Add your destinations to visualize a multi-city route.</p></div><span className="status"><i/> DEMO MODE</span></div><div className="planner-grid"><section className="panel inputs-panel"><div className="panel-head"><div><h3>Destinations</h3><p>Choose the cities you want to visit.</p></div><span className="count">{cities.length} stops</span></div><label className="field-label" htmlFor="city-count">NUMBER OF CITIES</label><input id="city-count" className="text-input" type="number" min="2" max="12" value={count} onChange={e=>updateCount(e.target.value)}/><div className="city-list">{cities.map((city,i)=><div className="city-field" key={i}><span className="stop-number">{i+1}</span><CitySearch
  value={city}
  placeholder={`Enter city ${i + 1}`}
  onChange={value => {
    updateCity(i, value);
    setSubmitted(false);
  }}
/><button className="clear" title="Clear city" onClick={()=>updateCity(i,"")}>×</button></div>)}</div>

{!valid && cities.every(c => c.trim()) && (
  <p style={{ color: "red", fontSize: "13px", marginTop: "10px" }}>
    Please enter different cities. Duplicate locations are not allowed.
  </p>
)}

<button className="primary full" disabled={!valid} onClick={()=>setSubmitted(true)}>show route on map <span>→</span></button><p className="hint">Demo: map markers are geocoded from the city names. Optimization API will be connected later.</p>{submitted&&<div className="success-note">Route preview requested. The line currently follows the entered order, not the backend's optimized order.</div>}</section><section className="panel map-panel"><div className="panel-head"><div><h3>Route visualization</h3><p>Destination markers and route preview</p></div><span className="live-tag">MAP VIEW</span></div><MapPanel cities={submitted?cities:[]} showRoute={submitted}/><div className="map-legend"><span><i className="legend-dot"/> Destination</span><span><i className="legend-line"/> Preview connection</span></div></section></div></main>;
}


function Developers() {
  const members = [
    "Arun Kumar Singh",
    "Abhiranjan Singh",
    "Suruti Kumari",
    "Bindiya Kumari",
    "Sadaf Ijaz"
  ];

  return (
    <main className="simple-page">
      <div className="eyebrow">THE PEOPLE BEHIND THE PROJECT</div>

      <h1>Meet the <em>team.</em></h1>

      <p className="intro">
        OptiRoute is built through teamwork, innovation and collaboration.
      </p>

      <div className="team-grid">
        {members.map((name, index) => (
          <article className="team-card" key={name}>
            <div className="team-avatar">
              {name.charAt(0)}
            </div>
            <h3>{name}</h3>
          </article>
        ))}
      </div>

      <div className="incharge">
        <div className="eyebrow">PROJECT GUIDANCE</div>
        <h2>Project Incharge</h2>
        <p>Project guidance and supervision.</p>
      </div>
    </main>
  );
}

function Contact(){return <main className="simple-page"><div className="eyebrow">GET IN TOUCH</div><h1>Contact <em>OptiRoute.</em></h1><p className="intro">For project information and collaboration, contact the OptiRoute development team.</p><div className="contact-card"><h3>Project enquiries</h3><p>Update this section with your official team email or project contact details.</p></div></main>}

export default function App(){
 const [page,setPage]=useState("home");
 return <div className="app-shell"><Navbar page={page} setPage={setPage}/>{page==="home"?<Home start={()=>setPage("workspace")}/>:page==="workspace"?<Workspace/>:page==="developers"?<Developers/>:<Contact/>}</div>;
}