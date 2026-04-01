import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function getShowSummary(title: string, description: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Summarize this show in a catchy, one-sentence marketing blurb: Title: ${title}, Description: ${description}`,
    });
    return response.text || "No summary available.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Experience the magic of live performance.";
  }
}

export async function getShowRecommendations(genres: string[]) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Based on these genres: ${genres.join(", ")}, suggest 3 fictional show titles and brief descriptions for a seat booking app. Format as JSON array of objects with 'title' and 'description'.`,
      config: { responseMimeType: "application/json" }
    });
    return JSON.parse(response.text || "[]");
  } catch (error) {
    console.error("Gemini Error:", error);
    return [];
  }
}
