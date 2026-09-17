import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

try {
  const response = await ai.models.generateContent({
    model: "gemini-3.6-flash",
    contents: "Say hello and confirm that the Gemini API is working.",
  });

  console.log("✅ Gemini API is working!");
  console.log(response.text);
} catch (error) {
  console.error("❌ Gemini API test failed:");
  console.error(error);
}