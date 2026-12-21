export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

export async function sendMessage(message, conversationId) {
    const response = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, conversationId })
    });

    if (!response.ok) {
        throw new Error("Error al comunicar con el servidor");
    }

    return response.json();
}

// Las fotos se piden al backend, que es quien tiene la clave de Google
export function photoUrl(photoName) {
    return `${API_URL}/api/photo?name=${encodeURIComponent(photoName)}`;
}
