const { GoogleGenAI } = require("@google/genai");
const { searchPlaces } = require("./places");

let client;

function getClient() {
    if (!process.env.GEMINI_API_KEY) {
        throw new Error(
            "Falta configurar GEMINI_API_KEY dins de l'arxiu .env !!"
        );
    }

    if (!client) {
        client = new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY
        });
    }

    return client;
}

function getModel() {
    return process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Llama a Gemini y, si el modelo está saturado (503), reintenta hasta 3 veces
// esperando 1 s y luego 2 s. Otros errores (429, 404...) se devuelven tal cual.
async function generate(ai, request) {
    const maxAttempts = 3;

    for (let attempt = 1; ; attempt++) {
        try {
            return await ai.models.generateContent(request);
        } catch (err) {
            if (err.status !== 503 || attempt >= maxAttempts) 
                throw err;

            console.warn(`Gemini s'ha saturat (503). Reintent ${attempt}/${maxAttempts - 1}...`);
            await sleep(1000 * 2 ** (attempt - 1));
        }
    }
}

async function extractCriteria(message, currentCriteria) {
    const ai = getClient();

    const response = await generate(ai, {
        model: getModel(),
        contents: `Els criteris actuals son: ${JSON.stringify(currentCriteria)}
Mensaje del usuario: ${message}`,
        config: {
            systemInstruction: `Extrae los criterios de búsqueda de lugares del mensaje del usuario.
                Mantén los criterios actuales salvo que el usuario los cambie.
                Pon el dato en null cuando no lo encuentres.
                Si falta un dato esencial, pon "enough_info" en false
                y escribe en "clarify_quest" la pregunta para pedir esa información. Responde usando el mismo idioma que el usuario, el idioma se detecta cuando se pide el lugar de forma explicita.`,
            responseMimeType: "application/json",
            responseJsonSchema: {
                type: "object",
                properties: {
                    place_type: { type: ["string", "null"] },
                    place_ubi: { type: ["string", "null"] },
                    place_max_distance: { type: ["number", "null"] },
                    place_schedule: { type: ["string", "null"] },
                    place_preferencies: { type: "array", items: { type: "string" } },
                    enough_info: { type: "boolean" },
                    clarify_quest: { type: ["string", "null"] }
                },
                required: [
                    "place_type", "place_ubi", "place_max_distance", "place_schedule",
                    "place_preferencies", "enough_info", "clarify_quest"
                ]
            }
        }
    });

    return JSON.parse(response.text);
}

const tools = [{
    functionDeclarations: [{
        name: "search_places",
        description: "Busca lugares (cafeterías, restaurantes, tiendas...) según los criterios del usuario",
        parametersJsonSchema: {
            type: "object",
            properties: {
                place_type: { type: "string" },
                place_ubi: { type: "string" },
                place_max_distance: { type: "number" },
                place_preferencies: { type: "array", items: { type: "string" } }
            },
            required: ["place_type", "place_ubi"]
        }
    }]
}];

async function askLLM(message, criteria) {
    const ai = getClient();
    const model = getModel();

    // null = en este mensaje no se ha buscado ningún lugar.
    // Es local a cada llamada para que no se mezclen entre usuarios ni entre turnos.
    let foundPlaces = null;

    const config = {
        systemInstruction: `
            Eres un asistente conversacional que ayuda a encontrar
            lugares de interés, como cafeterías, restaurantes y tiendas.

            Responde siempre en el idioma del último mensaje del usuario.
            Cuando tengas suficientes datos, usa la herramienta search_places.
            Basa tu respuesta SOLO en los resultados de la herramienta, no inventes lugares.
            Si la herramienta no devuelve resultados, dilo claramente.
            Los lugares encontrados se muestran al usuario en tarjetas aparte,
            así que no los enumeres: resume en una o dos frases,
            en texto plano y sin Markdown.
            Sé amable con el usuario en un tono fresco.

            Criterios actuales de búsqueda: ${JSON.stringify(criteria)}
        `,
        tools
    };

    const contents = [{ role: "user", parts: [{ text: message }] }];

    let response = await generate(ai, { model, contents, config });

    // Mientras el modelo pida tools, las ejecutamos (máximo 3 vueltas por seguridad)
    for (let i = 0; i < 3; i++) {
        const calls = response.functionCalls;
        if (!calls || calls.length === 0) break;

        // Guardamos la respuesta completa del modelo, tal cual
        contents.push(response.candidates[0].content);

        const resultParts = [];
        for (const call of calls) {
            const places = await searchPlaces(call.args);

            // Esto son los lugares que se devuelven al usuario, para que pueda verlos en tarjetas aparte.
            if (Array.isArray(places)) foundPlaces = places;

            // Al modelo solo le damos lo imprescindible (nunca los tokens!!)
            const forModel = Array.isArray(places)
                ? places.map(({ name, address, rating, reviews, price_level, open_now }) =>
                    ({ name, address, rating, reviews, price_level, open_now }))
                : places;

            resultParts.push({
                functionResponse: {
                    name: call.name,
                    response: { result: forModel }
                }
            });
        }
        contents.push({ role: "user", parts: resultParts });

        response = await generate(ai, { model, contents, config });
    }

    return { text: response.text, places: foundPlaces };
}

module.exports = { askLLM, extractCriteria };
