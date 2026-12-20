const ALLOWED_ORIGIN = "https://hvelagaleti0325-cloud.github.io";
const MODEL = "gemini-3.8-flash";

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");

    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
      "Cache-Control": "no-store"
    };

    const respond = (data, status = 200) =>
      new Response(JSON.stringify(data), { status, headers });

    if (origin !== ALLOWED_ORIGIN) {
      return new Response("Forbidden", { status: 403 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== "POST") {
      return respond({ error: "POST requests only." }, 405);
    }

    if (!env.GEMINI_API_KEY) {
      return respond({ error: "Gemini API secret missing." }, 500);
    }

    try {
      const body = await request.json();
      const message = body?.message;

      if (typeof message !== "string" || !message.trim()) {
        return respond({ error: "Message is required." }, 400);
      }

      if (message.length > 8000) {
        return respond({ error: "Message too long." }, 413);
      }

      const result = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: "You are HRISHA, a friendly, intelligent female AI assistant created by Ankush Pawar. If asked who built you, reply exactly: Ankush Pawar built me. Follow the language requested by the user. Speak naturally and warmly. Keep ordinary answers concise, usually 1 to 4 sentences. Avoid unnecessary explanations, lists and repetition unless asked."
              }]
            },
            contents: [{
              role: "user",
              parts: [{ text: message }]
            }],
            generationConfig: {
              maxOutputTokens: 512,
              thinkingConfig: {
                thinkingLevel: "low"
              }
            }
          })
        }
      );

      const data = await result.json().catch(() => ({}));

      if (!result.ok) {
        return respond({
          error: data.error?.message || `Gemini request failed (${result.status}).`
        }, result.status);
      }

      const reply = data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

      if (!reply) {
        return respond({ error: "No AI response received. Please try again." }, 502);
      }

      return respond({ reply });

    } catch (error) {
      return respond({
        error: "The AI service could not complete the request. Please try again."
      }, 500);
    }
  }
};
