<script setup>
import { ref } from "vue";
import ChatWindow from "./components/ChatWindow.vue";
import MapView from "./components/MapView.vue";
import PlaceCard from "./components/PlaceCard.vue";

const places = ref([]);
const criteria = ref(null);
// Esto es el index del lugar seleccionado: lo comparten la tarjeta y el mapa
const selected = ref(0);

// { lat, lng } del usuario. Se rellenará en la tarea 6.5 (geolocalización).
// Para probar ya el marcador "Ets aquí" y la distancia, puedes poner
// temporalmente: ref({ lat: 41.387, lng: 2.17 })
const userLocation = ref(null);

// El chat avisa cuando llegan lugares nuevos
function onResults({ places: found, criteria: c }) {
    places.value = found;
    criteria.value = c;
    selected.value = 0;
}
</script>

<template>
    <main class="layout">
        <aside class="chat-panel">
            <ChatWindow @results="onResults" />
        </aside>

        <section class="map-area">
            <MapView
                v-model="selected"
                class="map-view"
                :places="places"
                :user-location="userLocation"
            />

            <PlaceCard
                v-if="places.length"
                v-model="selected"
                class="place-card"
                :places="places"
                :criteria="criteria"
                :user-location="userLocation"
            />
        </section>
    </main>
</template>

<style>
html, body, #app {
    height: 100%;
    margin: 0;
}
</style>

<style scoped>
.layout {
    display: flex;
    height: 100%;
}

.chat-panel {
    width: 360px;
    flex-shrink: 0;
    border-right: 1px solid #e3e3e3;
    background: #fff;
}

.map-area {
    position: relative;
    flex: 1;
}

.map-view {
    position: absolute;
    inset: 0;
}

.place-card {
    position: absolute;
    z-index: 2;
    right: 28px;
    bottom: 24px;
    width: min(320px, calc(100% - 56px));
}

@media (max-width: 700px) {
    .layout {
        flex-direction: column;
    }
    .chat-panel {
        width: 100%;
        height: 55%;
        border-right: none;
        border-bottom: 1px solid #e3e3e3;
    }
    .map-area {
        flex: 1;
    }
}
</style>