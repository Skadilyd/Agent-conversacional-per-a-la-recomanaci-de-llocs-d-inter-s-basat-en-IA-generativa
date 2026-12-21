const express = require("express");
const router = express.Router();

const { processMessage } = require("../agent/agent");

router.post("/", async (req, res) => {
    try {
        const { message, conversationId } = req.body;

        if (!message) {
            return res.status(400).json({
                error: "Message is required"
            });
        }

        const result = await processMessage(
            message,
            conversationId
        );

        res.json(result);

    } catch (error) {
    console.error(error);

    const busy = error.status === 503 || error.status === 429;

    res.status(busy ? 503 : 500).json({
        error: busy ? "AI service busy" : "Internal server error"
    });
}
});

module.exports = router;
