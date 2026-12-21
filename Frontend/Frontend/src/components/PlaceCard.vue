<script setup>
import { computed } from "vue";
import { photoUrl } from "../services/api";

const props = defineProps({
    places: { type: Array, required: true },
    // Criterios de la conversación (objeto "criteria" que devuelve el backend)
    criteria: { type: Object, default: null },
    // { lat, lng } del usuario. Opcional: sin él no se muestra la distancia
    userLocation: { type: Object, default: null }
});

// Índice del lugar mostrado. Con v-model el padre (el mapa) podrá sincronizarlo
const index = defineModel({ default: 0 });

const total = computed(() => props.places.length);
const place = computed(() => props.places[index.value] ?? null);

function prev() {
    index.value = (index.value - 1 + total.value) % total.value;
}
function next() {
    index.value = (index.value + 1) % total.value;
}

// Etiquetas: criterios que se han usado para buscar
const tags = computed(() => {
    const c = props.criteria;
    if (!c) return [];
    return [
        c.place_type,
        c.place_ubi,
        ...(c.place_preferencies || []),
        c.place_schedule
    ].filter(Boolean);
});

// Valoración
const ratingText = computed(() =>
    place.value?.rating != null
        ? place.value.rating.toLocaleString("ca", { minimumFractionDigits: 1 })
        : null
);

// Precio
const PRICES = {
    PRICE_LEVEL_FREE: "Gratuït",
    PRICE_LEVEL_INEXPENSIVE: "€",
    PRICE_LEVEL_MODERATE: "€€",
    PRICE_LEVEL_EXPENSIVE: "€€€",
    PRICE_LEVEL_VERY_EXPENSIVE: "€€€€"
};
const price = computed(() => PRICES[place.value?.price_level] ?? null);

// Horario de hoy (Google lo devuelve de lunes a domingo)
const todayHours = computed(() => {
    const hours = place.value?.hours;
    if (!hours?.length) return null;
    return hours[(new Date().getDay() + 6) % 7] ?? null;
});

// Distancia en línea recta entre el usuario y el lugar (fórmula de Haversine)
const distance = computed(() => {
    const u = props.userLocation;
    const p = place.value;
    if (!u || p?.lat == null || p?.lng == null) return null;

    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(p.lat - u.lat);
    const dLng = toRad(p.lng - u.lng);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(u.lat)) * Math.cos(toRad(p.lat)) * Math.sin(dLng / 2) ** 2;
    const km = 2 * 6371 * Math.asin(Math.sqrt(h));

    return km < 1
        ? `${Math.round(km * 1000)} m`
        : `${km.toLocaleString("ca", { maximumFractionDigits: 1 })} km`;
});
</script>

<template>
    <article v-if="place" class="card" aria-label="Lloc recomanat">
        <ul v-if="tags.length" class="tags">
            <li v-for="tag in tags" :key="tag">{{ tag }}</li>
        </ul>

        <div class="media">
            <img
                v-if="place.photo"
                :key="place.id"
                :src="photoUrl(place.photo)"
                :alt="place.name"
                loading="lazy"
            />
            <div v-else class="no-photo">Sense foto</div>

            <template v-if="total > 1">
                <button class="arrow arrow--prev" type="button"
                        aria-label="Lloc anterior" @click="prev">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none"
                         stroke="currentColor" stroke-width="2.5"
                         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M15 5l-7 7 7 7" />
                    </svg>
                </button>
                <button class="arrow arrow--next" type="button"
                        aria-label="Lloc següent" @click="next">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none"
                         stroke="currentColor" stroke-width="2.5"
                         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M9 5l7 7-7 7" />
                    </svg>
                </button>
            </template>
        </div>

        <div class="info">
            <div class="row row--title">
                <h2 class="name">{{ place.name }}</h2>
                <span v-if="ratingText" class="rating"
                      :aria-label="`Valoració ${ratingText} de 5`">
                    ★ {{ ratingText }}
                    <span v-if="place.reviews" class="reviews">({{ place.reviews }})</span>
                </span>
            </div>

            <p class="row hours">
                <span v-if="place.open_now === true" class="status status--open">Obert ara</span>
                <span v-else-if="place.open_now === false" class="status status--closed">Tancat ara</span>
                <span class="muted">{{ todayHours || "Horari no disponible" }}</span>
            </p>

            <p v-if="distance || price" class="row">
                <span v-if="distance">Distància: {{ distance }}</span>
                <span v-if="price">Preu: {{ price }}</span>
            </p>

            <p v-if="place.address" class="row muted">{{ place.address }}</p>

            <div class="footer">
                <a v-if="place.maps_url" :href="place.maps_url"
                   target="_blank" rel="noopener noreferrer">Obre a Google Maps</a>
                <span v-if="total > 1" class="counter">{{ index + 1 }} / {{ total }}</span>
            </div>
        </div>
    </article>
</template>

<style scoped>
.card {
    box-sizing: border-box;
    padding: 12px;
    background: #fff;
    border-radius: 12px;
    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.2);
    color: #222;
    font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    font-size: 13px;
    line-height: 1.4;
}

/* Etiquetas con los criterios */
.tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0 0 10px;
    padding: 0;
    list-style: none;
}

.tags li {
    padding: 3px 8px;
    border-radius: 6px;
    background: #f0f0f0;
    color: #333;
    font-size: 12px;
}

/* Foto y flechas */
.media {
    position: relative;
    aspect-ratio: 4 / 3;
    border-radius: 6px;
    background: #e9e9e9;
}

.media img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 6px;
}

.no-photo {
    display: grid;
    place-items: center;
    height: 100%;
    color: #777;
}

.arrow {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 1px solid #222;
    border-radius: 50%;
    background: #fff;
    color: #222;
    cursor: pointer;
}

.arrow--prev { left: -20px; }
.arrow--next { right: -20px; }

.arrow:focus-visible {
    outline: 2px solid #222;
    outline-offset: 2px;
}

/* Información */
.info {
    margin-top: 10px;
}

.row {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    margin: 4px 0 0;
}

.row--title {
    justify-content: space-between;
    align-items: baseline;
    margin-top: 0;
}

.name {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
}

.rating {
    white-space: nowrap;
}

.reviews,
.muted {
    color: #666;
}

.status {
    font-weight: 600;
}
.status--open { color: #1e7a3b; }
.status--closed { color: #a12622; }

.footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 8px;
}

.footer a {
    color: #222;
}

.counter {
    color: #666;
}
</style>
