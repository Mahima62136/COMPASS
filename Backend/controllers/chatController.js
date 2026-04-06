import { GoogleGenAI } from "@google/genai";
import 'dotenv/config';
import { SYSTEM_PROMPT } from '../config/systemPrompt.js';

// The client gets the API key from the environment variable `GEMINI_API_KEY`.
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

export const getChatResponse = async (request, reply) => {
    try {
        const { message, history = [] } = request.body;

        if (!message) {
            return reply.status(400).send({ error: "Message is required" });
        }

        // Function to ensure alternating roles: user, model, user, model...
        function formatHistory(rawHistory) {
            const formatted = [];
            let lastRole = null;

            for (const item of rawHistory) {
                const role = item.role === "user" ? "user" : "model";

                // Skip if current role matches last role (Gemini requirement)
                if (role === lastRole) continue;

                formatted.push({
                    role,
                    parts: [{ text: item.content }]
                });
                lastRole = role;
            }
            return formatted;
        }

        const formattedHistory = formatHistory(history);

        // The contents array should only contain the conversation history and the new message.
        const contents = [
            ...formattedHistory,
            {
                role: "user",
                parts: [{ text: message }]
            }
        ];

        // Call the Gemini API with correct systemInstruction placement in the config object
        const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: contents,
            config: {
                systemInstruction: SYSTEM_PROMPT,
                maxOutputTokens: 1000,
                temperature: 0.7, // Added for more natural conversation
            }
        });

        // Debug log to check the persona in development
        if (process.env.NODE_ENV === 'development') {
            console.log("AI Response received for message:", message.substring(0, 30));
        }

        return reply.send({ response: response.text });
    } catch (err) {
        request.log.error("Gemini API Error Detail:", err);

        // Handle Quota issues specifically
        if (err.message?.includes('429') || err.message?.includes('Quota')) {
            return reply.status(429).send({
                error: "Compass is currently at full capacity (Quota exceeded). Please try again in a minute.",
                detail: err.message
            });
        }

        // Handle invalid API key
        if (err.message?.includes('API_KEY_INVALID') || err.message?.includes('401')) {
            return reply.status(401).send({
                error: "Invalid Gemini API Key. Please check your configuration.",
                detail: err.message
            });
        }

        return reply.status(500).send({
            error: "Failed to connect to COMPASS AI",
            message: "I'm having trouble connecting right now. Please try again later.",
            detail: process.env.NODE_ENV === 'development' ? err.message : undefined
        });
    }
};
