<script setup>
import { ref, nextTick } from "vue";
import { sendMessage } from "../services/api";

// Avisa al padre (App.vue) cuando llegan lugares nuevos
const emit = defineEmits(["results"]);

// sender: "agent" | "user" | "error"
const messages = ref([
    { sender: "agent", text: "Hola! Quin tipus de lloc estàs buscant?" }
]);
const input = ref("");
const conversationId = ref(null);
const loading = ref(false);
const listEl = ref(null);

function scrollToBottom() {
    nextTick(() => {
        if (listEl.value) {
            listEl.value.scrollTop = listEl.value.scrollHeight;
        }
    });
}

async function onSend() {
    const text = input.value.trim();
    if (!text || loading.value) return;

    messages.value.push({ sender: "user", text });
    input.value = "";
    loading.value = true;
    scrollToBottom();

    try {
        const data = await sendMessage(text, conversationId.value);
        // Guardamos el ID para que el backend recuerde los criterios
        conversationId.value = data.conversationId;
        messages.value.push({ sender: "agent", text: data.message });

        // places = null: no se ha buscado. places = []: se buscó y no hay nada.
        if (Array.isArray(data.places)) {
            emit("results", { places: data.places, criteria: data.criteria });
        }
    } catch (e) {
        console.error(e);
        messages.value.push({
            sender: "error",
            text: "Error, hi ha hagut un problema. Torna-ho a provar."
        });
    } finally {
        loading.value = false;
        scrollToBottom();
    }
}

// Enter envía Shift + Enter hace salto de línea
function onKeydown(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        onSend();
    }
}
</script>

<template>
    <section class="chat" aria-label="Xat amb l'agent">
        <div ref="listEl" class="messages" role="log" aria-live="polite">
            <div
                v-for="(m, i) in messages"
                :key="i"
                class="bubble"
                :class="`bubble--${m.sender}`"
            >
                {{ m.text }}
            </div>

            <div v-if="loading" class="bubble bubble--agent bubble--typing">
                Escrivint
                <span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
            </div>
        </div>

        <form class="composer" @submit.prevent="onSend">
            <textarea
                v-model="input"
                rows="2"
                placeholder="Llest per trobar el teu lloc ideal?"
                aria-label="Escriu el teu missatge"
                @keydown="onKeydown"
            ></textarea>

            <button
                type="submit"
                class="send"
                :disabled="!input.trim() || loading"
                aria-label="Envia el missatge"
            >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none"
                     stroke="currentColor" stroke-width="2.5"
                     stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
            </button>
        </form>
    </section>
</template>

<style scoped>
.chat {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: #fff;
    font-family: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}

.messages {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
}

.bubble {
    max-width: 85%;
    padding: 8px 12px;
    border-radius: 8px;
    font-size: 14px;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.bubble--agent {
    align-self: flex-start;
    background: #f0f0f0;
    color: #222;
}

.bubble--user {
    align-self: flex-end;
    background: #a8a8a8;
    color: #111;
}

.bubble--error {
    align-self: flex-start;
    background: #f0f0f0;
    color: #a12622;
}

.dots {
    display: inline-flex;
    gap: 3px;
    margin-left: 2px;
}

.dots i {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: currentColor;
    animation: blink 1.2s infinite ease-in-out;
}

.dots i:nth-child(2) { animation-delay: 0.2s; }
.dots i:nth-child(3) { animation-delay: 0.4s; }

@keyframes blink {
    0%, 80%, 100% { opacity: 0.25; }
    40% { opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
    .dots i { animation: none; opacity: 0.6; }
}

.composer {
    display: flex;
    flex-direction: column;
    margin: 12px;
    padding: 10px 12px;
    border: 1px solid #dcdcdc;
    border-radius: 12px;
    background: #fff;
}

.composer:focus-within {
    border-color: #222;
}

.composer textarea {
    border: none;
    outline: none;
    resize: none;
    font: inherit;
    font-size: 14px;
    line-height: 1.4;
    color: #222;
    background: transparent;
}

.composer textarea::placeholder {
    color: #9a9a9a;
}

.send {
    align-self: center;
    margin-top: 6px;
    width: 32px;
    height: 32px;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: #222;
    color: #fff;
    cursor: pointer;
}

.send:disabled {
    background: #c9c9c9;
    cursor: default;
}

.send:focus-visible {
    outline: 2px solid #222;
    outline-offset: 2px;
}
</style>
