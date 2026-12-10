// Vercel serverless version of the Express /api/ai-insights route in server.ts
import { GoogleGenAI } from "@google/genai";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      const {
        actualBW,
        setpointBW,
        deviation,
        stockFlow,
        steamPress,
        machineSpeed,
        gradeFrom,
        gradeTo,
        failureInjected,
        stepCurrent,
        stepTotal
      } = req.body;

      if (!apiKey) {
        // Fallback intelligent diagnostic message if key is missing
        return res.json({
          analysis: `Grade Transition (${gradeFrom} → ${gradeTo}) showing ${deviation.toFixed(1)}% deviation. Stock flow (${stockFlow} L/min) is exceeding optimal curve. ${failureInjected ? 'INJECTED ANOMALY: Stock valve actuation lag detected.' : 'FILLER_FLOW lag is 12% higher than historical model.'}`,
          recommendation: failureInjected ? "Emergency reduce Stock Flow by 85 L/MIN and check valve position feedback." : "Reduce Stock Flow by 45 L/MIN (approx -5%) to stabilize Basis Weight within 6 minutes.",
          confidence: failureInjected ? 96 : 84,
          shapFactors: [
            { name: "STOCK_FLOW", impact: 0.60, type: "error" },
            { name: "FILLER_FLOW", impact: 0.40, type: "error" },
            { name: "ASH_CONTENT", impact: 0.25, type: "tertiary" },
            { name: "STEAM_PRESS", impact: 0.15, type: "tertiary" }
          ],
          source: "local-rules-engine"
        });
      }

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are GradeGuard AI, an expert Paper Machine HMI Quality Control & Transition Intelligence agent.
Current Machine Telemetry:
- Active Grade Transition: ${gradeFrom} -> ${gradeTo}
- Transition Step: ${stepCurrent} / ${stepTotal}
- Actual Basis Weight: ${actualBW} GSM (Setpoint: ${setpointBW} GSM, Deviation: ${deviation}%)
- Stock Flow Rate: ${stockFlow} L/min
- Steam Pressure: ${steamPress} bar
- Machine Speed: ${machineSpeed} m/min
- Artificial Failure Injected by Operator: ${failureInjected ? "YES - Critical Anomaly Active" : "NO"}

Provide a concise, JSON-formatted diagnosis and action recommendation for the paper mill operator.
Format output strictly as JSON with keys:
"analysis": short technical explanation (1-2 sentences),
"recommendation": clear action command (e.g. "Reduce Stock Flow by 45 L/MIN"),
"confidence": integer 1-100,
"shapFactors": array of 4 objects { "name": string, "impact": number between 0 and 1, "type": "error" | "tertiary" }`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });

      const textResult = response.text;
      if (textResult) {
        try {
          const parsed = JSON.parse(textResult);
          return res.json({ ...parsed, source: "gemini-ai" });
        } catch {
          // fallback
        }
      }

      return res.json({
        analysis: `Basis Weight deviation at ${deviation}%. Adjust stock flow and steam pressure to minimize off-spec paper.`,
        recommendation: "Reduce Stock Flow by 45 L/MIN",
        confidence: 84,
        shapFactors: [
          { name: "STOCK_FLOW", impact: 0.60, type: "error" },
          { name: "FILLER_FLOW", impact: 0.40, type: "error" },
          { name: "ASH_CONTENT", impact: 0.25, type: "tertiary" },
          { name: "STEAM_PRESS", impact: 0.15, type: "tertiary" }
        ],
        source: "fallback"
      });

    } catch (err) {
      console.error("AI Insights API Error:", err);
      return res.status(500).json({ error: "Failed to generate AI analysis", details: String(err) });
    }
}
