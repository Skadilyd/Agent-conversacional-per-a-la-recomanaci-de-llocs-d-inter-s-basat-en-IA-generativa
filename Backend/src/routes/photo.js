const express = require("express");
const router = express.Router();

// GET /api/photo?name=places/<id>/photos/<id>
// Pide a Google la URL de la foto con la clave (que solo vive aquí)
// y redirige al navegador a esa URL, que ya no lleva la clave.
router.get("/", async (req, res) => {
    const { name } = req.query;

    // Validamos el formato para que nadie pueda pedir otras rutas de Google
    if (typeof name !== "string" || !/^places\/[\w-]+\/photos\/[\w-]+$/.test(name)) {
        return res.status(400).json({ error: "Invalid photo name" });
    }

    try {
        const url = `https://places.googleapis.com/v1/${name}/media?maxHeightPx=400&maxWidthPx=400&skipHttpRedirect=true`;

        const response = await fetch(url, {
            headers: { "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY }
        });

        if (!response.ok) {
            console.error("Error de Google Places (foto):", response.status);
            return res.status(502).json({ error: "Could not load photo" });
        }

        const data = await response.json();
        res.set("Cache-Control", "public, max-age=3600");
        res.redirect(data.photoUri);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Internal server error" });
    }
});

module.exports = router;
