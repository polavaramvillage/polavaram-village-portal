
document.addEventListener("DOMContentLoaded", function () {

  // ==========================================
  // 1. POLAVARAM VILLAGE LOCATION
  // ==========================================

  const villageLatitude = 18.59726;
  const villageLongitude = 84.17651;

  const villageCoordinates = [
    villageLatitude,
    villageLongitude
  ];

  const villageSearchLocation =
    "Polavaram, Tekkali, Srikakulam, Andhra Pradesh";

  // ==========================================
  // 2. IMPORTANT PLACES
  // ==========================================

  const importantPlaces = [

    {
  name: "Polavaram Gram Panchayat Office",
  icon: "🏛️",
  description: "Village administration and Panchayat services.",
  latitude: 18.595450357749908,
  longitude: 84.17786342335692
  },
  
    {
      name: "Post Office",
      icon: "📮",
      description: "Postal services and related facilities.",
      search: "Post Office"
    },

    {
      name: "Temples",
      icon: "🛕",
      description: "Places of worship and spiritual importance.",
      search: "Temples"
    },

    {
      name: "Anganwadi Center",
      icon: "👧",
      description: "Early childhood care and community services.",
      search: "Anganwadi Centre"
    },

    {
      name: "School",
      icon: "🏫",
      description: "Educational facilities serving the village.",
      search: "School"
    },

    {
      name: "Health Care",
      icon: "🏥",
      description: "Healthcare centres and medical facilities.",
      search: "Health Centre"
    },

    {
      name: "Bus Stop",
      icon: "🚌",
      description: "Local public transport access.",
      search: "Bus Stop"
    },

    {
      name: "Ponds",
      icon: "💧",
      description: "Village ponds and local water resources.",
      search: "Pond"
    },

    {
      name: "Ground",
      icon: "⚽",
      description: "Open grounds and community recreation spaces.",
      search: "Playground"
    },

    {
      name: "President's House",
      icon: "🏡",
      description: "Residential location not listed publicly.",
      private: true
    }

  ];

  // ==========================================
  // 3. DISPLAY IMPORTANT PLACES
  // ==========================================

  const placesGrid =
    document.getElementById("importantPlacesGrid");

  if (placesGrid) {

    placesGrid.innerHTML = "";

    importantPlaces.forEach(function (place) {

      const card = document.createElement("article");
      card.className = "place-card";

      const top = document.createElement("div");
      top.className = "place-top";

      const icon = document.createElement("div");
      icon.className = "place-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = place.icon;

      const title = document.createElement("h3");
      title.textContent = place.name;

      top.appendChild(icon);
      top.appendChild(title);

      const description = document.createElement("p");
      description.textContent = place.description;

      card.appendChild(top);
      card.appendChild(description);

      // Private residential location
      if (place.private) {

        const privateLabel = document.createElement("span");

        privateLabel.className = "place-private-label";

        privateLabel.textContent =
          "Location not publicly listed";

        card.appendChild(privateLabel);

      } else {

        let mapsUrl;

        // Exact coordinates available
        if (
          typeof place.latitude === "number" &&
          typeof place.longitude === "number"
        ) {

          mapsUrl =
            "https://www.google.com/maps/dir/?api=1&destination=" +
            encodeURIComponent(
              `${place.latitude},${place.longitude}`
            );

        } else {

          // Category search for places whose
          // exact locations are not verified
          const searchQuery =
            place.search + " " + villageSearchLocation;

          mapsUrl =
            "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(searchQuery);

        }

        const action = document.createElement("a");

        action.className = "place-action";
        action.href = mapsUrl;
        action.target = "_blank";
        action.rel = "noopener noreferrer";

        action.textContent =
          "Find on Google Maps ↗";

        action.setAttribute(
          "aria-label",
          "Find " + place.name + " on Google Maps"
        );

        card.appendChild(action);

      }

      placesGrid.appendChild(card);

    });

  }

  // ==========================================
  // 4. CREATE INTERACTIVE MAP
  // ==========================================

  const mapElement =
    document.getElementById("villageMap");

  if (!mapElement || typeof L === "undefined") {

    console.error(
      "Leaflet map library could not be loaded."
    );

    return;
  }

  const map = L.map("villageMap", {
    center: villageCoordinates,
    zoom: 15,
    minZoom: 5,
    maxZoom: 22,
    zoomControl: true,
    scrollWheelZoom: true,
    doubleClickZoom: true,
    touchZoom: true,
    boxZoom: true,
    keyboard: true
  });

  // ==========================================
  // 5. STANDARD MAP LAYER
  // ==========================================

  const standardLayer = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',

      maxNativeZoom: 19,
      maxZoom: 22,
      keepBuffer: 4,
      updateWhenZooming: false
    }
  );

  // ==========================================
  // 6. SATELLITE MAP LAYER
  // ==========================================

  const satelliteLayer = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      attribution: "Tiles &copy; Esri",

      maxNativeZoom: 19,
      maxZoom: 22,
      keepBuffer: 4,
      updateWhenZooming: false
    }
  );

  // ==========================================
  // 7. LOAD STANDARD MAP INITIALLY
  // ==========================================

  standardLayer.addTo(map);

  let currentLayer = standardLayer;

  // ==========================================
  // 8. VILLAGE LOCATION MARKER
  // ==========================================

  const villageMarker =
    L.marker(villageCoordinates).addTo(map);

  villageMarker.bindPopup(`
    <div style="min-width:150px; line-height:1.6;">
      <strong>Polavaram Village</strong><br>
      Tekkali Mandal<br>
      Srikakulam District<br>
      Andhra Pradesh – 532201
    </div>
  `);

  villageMarker.openPopup();

  // ==========================================
  // 9. MAP BUTTONS
  // ==========================================

  const standardBtn =
    document.getElementById("standardBtn");

  const satelliteBtn =
    document.getElementById("satelliteBtn");

  const locateBtn =
    document.getElementById("locateBtn");

  // ==========================================
  // 10. SWITCH TO STANDARD MAP
  // ==========================================

  standardBtn.addEventListener("click", function () {

    if (currentLayer !== standardLayer) {

      map.removeLayer(currentLayer);

      standardLayer.addTo(map);

      currentLayer = standardLayer;
    }

    standardBtn.classList.add("active");
    satelliteBtn.classList.remove("active");

    standardBtn.setAttribute("aria-pressed", "true");
    satelliteBtn.setAttribute("aria-pressed", "false");

    map.invalidateSize();

  });

  // ==========================================
  // 11. SWITCH TO SATELLITE MAP
  // ==========================================

  satelliteBtn.addEventListener("click", function () {

    if (currentLayer !== satelliteLayer) {

      map.removeLayer(currentLayer);

      satelliteLayer.addTo(map);

      currentLayer = satelliteLayer;
    }

    satelliteBtn.classList.add("active");
    standardBtn.classList.remove("active");

    satelliteBtn.setAttribute("aria-pressed", "true");
    standardBtn.setAttribute("aria-pressed", "false");

    map.invalidateSize();

  });

  // ==========================================
  // 12. RETURN TO VILLAGE LOCATION
  // ==========================================

  locateBtn.addEventListener("click", function () {

    map.flyTo(
      villageCoordinates,
      18,
      {
        animate: true,
        duration: 1.2
      }
    );

    villageMarker.openPopup();

  });

  // ==========================================
  // 13. CURRENT YEAR
  // ==========================================

  const yearElement =
    document.getElementById("currentYear");

  if (yearElement) {

    yearElement.textContent =
      new Date().getFullYear();

  }

  // ==========================================
  // 14. HANDLE MAP TILE ERRORS
  // ==========================================

  function handleTileError(event) {

    console.warn(
      "Some map tiles could not be loaded. Check the map provider or internet connection.",
      event
    );

  }

  standardLayer.on("tileerror", handleTileError);

  satelliteLayer.on("tileerror", handleTileError);

  // ==========================================
  // 15. FIX MAP SIZE
  // ==========================================

  setTimeout(function () {

    map.invalidateSize();

  }, 300);

  window.addEventListener("resize", function () {

    map.invalidateSize();

  });

});
