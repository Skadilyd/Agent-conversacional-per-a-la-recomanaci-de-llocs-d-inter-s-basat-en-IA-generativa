<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from "vue";
import { setOptions, importLibrary } from "@googlemaps/js-api-loader";

const props = defineProps({
    places: { type: Array, default: () => [] },
    // { lat, lng } del usuario (opcional). Si existe, se dibuja "Ets aquí"
    userLocation: { type: Object, default: null }
});

// Índice del lugar seleccionado, sincronizado con la tarjeta (v-model)
const selected = defineModel({ default: 0 });

const mapEl = ref(null);
const error = ref(null);

// Los objetos de Google NO deben ser reactivos de Vue: por eso son variables normales
let map = null;
let lib = null;          // { AdvancedMarkerElement, PinElement, LatLngBounds }
let placeMarkers = [];   // [{ index, marker, pin }]
let userMarker = null;

// Vista inicial (toda Cataluña) hasta que haya resultados
const DEFAULT_CENTER = { lat: 41.6, lng: 1.8 };
const DEFAULT_ZOOM = 8;

function hasCoords(p) {
    return p && p.lat != null && p.lng != null;
}

// Marcador seleccionado en rojo y más grande; el resto en gris
function styleMarkers() {
    placeMarkers.forEach(({ index, marker, pin }) => {
        const active = index === selected.value;
        pin.background = active ? "#b3261e" : "#757575";
        pin.borderColor = active ? "#7a1914" : "#4a4a4a";
        pin.glyphColor = "#ffffff";
        pin.scale = active ? 1.25 : 1;
        marker.zIndex = active ? 10 : 1;
    });
}

function clearPlaces() {
    placeMarkers.forEach(({ marker }) => {
        marker.map = null;
    });
    placeMarkers = [];
}

function drawPlaces() {
    if (!map || !lib) return;
    clearPlaces();

    props.places.forEach((place, index) => {
        if (!hasCoords(place)) return;

        const pin = new lib.PinElement({ glyphColor: "#ffffff" });
        const marker = new lib.AdvancedMarkerElement({
            map,
            position: { lat: place.lat, lng: place.lng },
            title: place.name,
            content: pin.element,
            gmpClickable: true
        });

        // Clic en el marcador -> se selecciona ese lugar (y cambia la tarjeta)
        marker.addListener("click", () => {
            selected.value = index;
        });

        placeMarkers.push({ index, marker, pin });
    });

    styleMarkers();
}

function drawUser() {
    if (!map || !lib) return;

    if (userMarker) {
        userMarker.map = null;
        userMarker = null;
    }
    if (!props.userLocation) return;

    const el = document.createElement("div");
    el.style.cssText =
        "display:flex;flex-direction:column;align-items:center;gap:2px;" +
        "font:600 12px Inter,system-ui,sans-serif;color:#111;" +
        "text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff;";
    el.innerHTML =
        "<span>Ets aquí</span>" +
        '<span style="width:14px;height:14px;border-radius:50%;background:#111;' +
        'border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);"></span>';

    userMarker = new lib.AdvancedMarkerElement({
        map,
        position: { lat: props.userLocation.lat, lng: props.userLocation.lng },
        title: "Ets aquí",
        content: el,
        zIndex: 20
    });
}

// Encuadra el mapa para que se vean todos los lugares (y al usuario, si hay)
function fitView() {
    if (!map || !lib) return;

    const points = props.places
        .filter(hasCoords)
        .map((p) => ({ lat: p.lat, lng: p.lng }));

    if (props.userLocation) {
        points.push({ lat: props.userLocation.lat, lng: props.userLocation.lng });
    }

    if (points.length === 0) return;

    if (points.length === 1) {
        map.setCenter(points[0]);
        map.setZoom(15);
        return;
    }

    const bounds = new lib.LatLngBounds();
    points.forEach((pt) => bounds.extend(pt));
    map.fitBounds(bounds, 60);
}

// Si el lugar elegido queda fuera de la vista, movemos el mapa hasta él
function panToSelected() {
    const place = props.places[selected.value];
    if (!map || !hasCoords(place)) return;

    const position = { lat: place.lat, lng: place.lng };
    const bounds = map.getBounds();
    if (!bounds || bounds.contains(position)) return;

    map.panTo(position);
}

watch(() => props.places, () => {
    drawPlaces();
    fitView();
});

watch(selected, () => {
    styleMarkers();
    panToSelected();
});

watch(() => props.userLocation, () => {
    drawUser();
    fitView();
}, { deep: true });

onMounted(async () => {
    const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    if (!key) {
        error.value = "Falta VITE_GOOGLE_MAPS_API_KEY al fitxer .env del frontend.";
        return;
    }

    try {
        setOptions({ key, language: "ca" });

        const { Map } = await importLibrary("maps");
        const { AdvancedMarkerElement, PinElement } = await importLibrary("marker");
        const { LatLngBounds, ControlPosition } = await importLibrary("core");

        lib = { AdvancedMarkerElement, PinElement, LatLngBounds };

        map = new Map(mapEl.value, {
            center: DEFAULT_CENTER,
            zoom: DEFAULT_ZOOM,
            // Necesario para los marcadores avanzados. DEMO_MAP_ID sirve para desarrollo
            mapId: "DEMO_MAP_ID",
            disableDefaultUI: true,
            zoomControl: true,
            zoomControlOptions: { position: ControlPosition.TOP_RIGHT },
            gestureHandling: "greedy",
            clickableIcons: false
        });

        drawPlaces();
        drawUser();
        fitView();
    } catch (e) {
        console.error(e);
        error.value = "No s'ha pogut carregar el mapa.";
    }
});

onBeforeUnmount(() => {
    clearPlaces();
    if (userMarker) userMarker.map = null;
    map = null;
});
</script>

<template>
    <div class="map-wrap">
        <div
            ref="mapEl"
            class="map"
            role="application"
            aria-label="Mapa amb els llocs recomanats"
        ></div>
        <p v-if="error" class="map-error" role="alert">{{ error }}</p>
    </div>
</template>

<style scoped>
.map-wrap {
    background: #e9e6df;
}

.map {
    position: absolute;
    inset: 0;
}

.map-error {
    position: absolute;
    top: 16px;
    left: 50%;
    transform: translateX(-50%);
    max-width: calc(100% - 32px);
    margin: 0;
    padding: 8px 12px;
    border-radius: 8px;
    background: #fff;
    color: #a12622;
    font: 13px/1.4 Inter, system-ui, sans-serif;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);
}
</style>