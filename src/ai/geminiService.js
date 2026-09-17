import { GoogleGenAI } from "@google/genai";

export const MODELS = ["gemini-3.5-flash-lite", "gemini-3.6-flash"];

export async function generateMedicalAnalysis(prompt, image) {
  if (!process.env.GEMINI_API_KEY) {
    const error = new Error("Gemini API is not configured.");
    error.code = "GEMINI_NOT_CONFIGURED";
    throw error;
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  let response;

  for (const [index, model] of MODELS.entries()) {
    try {
      response = await ai.models.generateContent({
        model,
        contents: image
          ? [{
              role: "user",
              parts: [
                { text: prompt },
                { inlineData: { mimeType: image.mimeType, data: image.data } },
              ],
            }]
          : prompt,
        config: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      });
      if (response?.text?.trim()) break;
      if (index === MODELS.length - 1) break;
    } catch (error) {
      const isTransientProviderError = error.status === 503 || error.code === 503 || error.status === "UNAVAILABLE";
      if (!isTransientProviderError || index === MODELS.length - 1) throw error;
    }
  }

  if (!response?.text?.trim()) {
    const error = new Error("Gemini returned an empty response.");
    error.code = "GEMINI_EMPTY_RESPONSE";
    throw error;
  }

  return response.text;
}