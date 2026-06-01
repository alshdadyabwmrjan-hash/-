/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Enable large payloads for files/images
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Initialize the Google Gen AI client with User-Agent telemetry
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Endpoint to generate meeting agenda
app.post("/api/generate-agenda", async (req, res) => {
  try {
    const { text, filesInfo, images, additionalInstructions } = req.body;

    if (!text && (!images || images.length === 0)) {
       res.status(400).json({ error: "Please upload a document or enter notes to build the agenda." });
       return;
    }

    // Build the contents payload for Gemini
    const contents: any[] = [];

    // Add instructions and raw text content if available
    let textPrompt = `You are a world-class meeting design specialist and professional coach. Your task is to analyze the provided document inputs (raw text, notes, or images) and generate a meticulously structured, productive meeting agenda.

Ensure the generated meeting is:
1. Highly logical, transitioning smoothly from one item to the next.
2. Allocated realistic durations based on the complexity of each topic.
3. Engaging, identifying specific stakeholders, assigning them as presenters/facilitators, and clearly spelling out their roles and involvement in the meeting. If stakeholders aren't explicitly mentioned, deduce who they would be based on the content (e.g., Lead Engineer, Product Owner, QA Lead, Sponsor) and invent logical roles and names.
4. Actionable, containing detailed step-by-step breakdowns/talking points for each topic, along with any required materials.

`;

    if (additionalInstructions) {
      textPrompt += `Additional User Directives to prioritize:\n"${additionalInstructions}"\n\n`;
    }

    if (text) {
      textPrompt += `DOCUMENT INNER CONTENT:\n${text}\n\n`;
    }

    if (filesInfo && filesInfo.length > 0) {
      textPrompt += `Uploaded Files Info:\n${filesInfo.map((f: any) => `- Name: ${f.name}, Type: ${f.type}`).join("\n")}\n\n`;
    }

    textPrompt += "Generate the meeting agenda strictly conforming to the requested JSON response schema.";

    contents.push({ text: textPrompt });

    // Append images if sent as base64 inlineData
    if (images && images.length > 0) {
      for (const img of images) {
        if (img.base64 && img.mimeType) {
          // base64 contains standard prefix sometimes, slice it down if necessary
          const cleanBase64 = img.base64.includes(";base64,") 
            ? img.base64.split(";base64,")[1] 
            : img.base64;
          contents.push({
            inlineData: {
              mimeType: img.mimeType,
              data: cleanBase64
            }
          });
        }
      }
    }

    // Request the agenda from Gemini 3.5 Flash
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction: "You are a professional corporate and technical meeting facilitator. You specialize in designing high-productivity agendas where time is tracked, expectations are clear, and every presenter is accountable.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            meetingTitle: { 
              type: Type.STRING, 
              description: "A professional, punchy and descriptive title for the meeting." 
            },
            meetingDescription: { 
              type: Type.STRING, 
              description: "A concise overview of the meeting background, objectives, and desired outcomes." 
            },
            suggestedFormat: { 
              type: Type.STRING, 
              description: "E.g., Workshop, Technical Deep Dive, Strategic Review, Sprint Planning, Brainstorming" 
            },
            totalDurationMinutes: { 
              type: Type.INTEGER, 
              description: "The total duration of the meeting in minutes sum of all topics." 
            },
            stakeholders: {
              type: Type.ARRAY,
              description: "Key participants required for the meeting.",
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING, description: "Full name of the stakeholder." },
                  role: { type: Type.STRING, description: "Professional role, e.g., Product Manager, VP of Engineering." },
                  involvement: { type: Type.STRING, description: "Explanation of why they must attend and their specific contribution." }
                },
                required: ["name", "role", "involvement"]
              }
            },
            topics: {
              type: Type.ARRAY,
              description: "Timeline sequence of topics to cover.",
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: "A short unique alphanumeric slug, e.g., intro, tech_arch, debug_plan." },
                  title: { type: Type.STRING, description: "The topic or session title." },
                  description: { type: Type.STRING, description: "Brief description of what will be discussed during this slot." },
                  durationMinutes: { type: Type.INTEGER, description: "Time allocated in minutes." },
                  presenter: { type: Type.STRING, description: "Name of the presenting stakeholder or 'All Team'." },
                  breakdown: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Step-by-step agenda items, tasks, or prompt questions during this topic."
                  },
                  requiredMaterials: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Documentation, dashboards, or resources needed specifically for this topic."
                  }
                },
                required: ["id", "title", "description", "durationMinutes", "presenter"]
              }
            }
          },
          required: ["meetingTitle", "meetingDescription", "suggestedFormat", "totalDurationMinutes", "stakeholders", "topics"]
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) {
      throw new Error("Zero-length response returned from Gemini.");
    }

    const parsedAgenda = JSON.parse(jsonText.trim());
    res.json(parsedAgenda);
  } catch (err: any) {
    console.error("Gemini Agenda Generation Error:", err);
    res.status(500).json({ error: err.message || "Failed to generate agenda. Please check inputs and API settings." });
  }
});

// Endpoint to assess meeting agenda risks
app.post("/api/assess-agenda", async (req, res) => {
  try {
    const { agenda } = req.body;
    if (!agenda || !agenda.topics || agenda.topics.length === 0) {
      res.status(400).json({ error: "Agenda data is missing or empty." });
      return;
    }

    const textPrompt = `You are a professional corporate agile coach and specialized facilitator. Your task is to perform an Agenda Risk Assessment.
Analyze the following meeting agenda details:
Title: ${agenda.meetingTitle}        
Description: ${agenda.meetingDescription}
Total Duration: ${agenda.totalDurationMinutes} minutes

Stakeholders:
${JSON.stringify(agenda.stakeholders, null, 2)}

Topics/Timeline Sequence:
${JSON.stringify(agenda.topics, null, 2)}

Identify potential real-world problems based on:
1. "Overly optimistic duration" - allocating too few minutes for highly complex or crowded topics (e.g., only 5 minutes for a major architecture rewrite sign-off or listing 10 steps in a 5-minute window).
2. "Presenter bottleneck" - where a single presenter covers too many slots in a row or carries a disproportionately high (e.g., >60%) share of active presentation minutes.
3. "Pacing and flow" - lack of brief interactive buffers, Q&A blocks, or logical sequencing.
4. "Preparation gaps" - if critical technical or strategic discussions have empty 'requiredMaterials' parameters.

Generate the detailed risk assessment object strictly validating against the requested JSON format response schema. Ensure each risk has a severity label strictly matching 'low', 'medium', or 'critical'. Provide granular suggestions to mitigate or optimize the pacing.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: { text: textPrompt },
      config: {
        systemInstruction: "You are a world-class workspace operations advisor and corporate meeting auditor. You audit agendas to prevent burnout, optimize team involvement, and guarantee accurate session pacing.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallRiskScore: { 
              type: Type.STRING, 
              description: "Should be 'Low', 'Medium', or 'High'." 
            },
            summary: { 
              type: Type.STRING, 
              description: "A summary evaluating the practicality of the agenda design (2-3 sentences max)." 
            },
            risks: {
              type: Type.ARRAY,
              description: "List of identified meeting flaws or warning flags.",
              items: {
                type: Type.OBJECT,
                properties: {
                  topicId: { type: Type.STRING, description: "The unique slug/id of the target topic if applicable, or leave empty if general layout issues." },
                  topicTitle: { type: Type.STRING, description: "Title of the item or 'General Agenda pacing'." },
                  severity: { type: Type.STRING, description: "Must be 'low', 'medium', or 'critical'." },
                  conflictType: { type: Type.STRING, description: "E.g., Overly Optimistic, Presenter Bottleneck, Dependency Gap, Missing Buffer" },
                  description: { type: Type.STRING, description: "Clear explanation of why this presents a danger to meeting efficiency." },
                  suggestion: { type: Type.STRING, description: "How to fix this issue (e.g., split into different sessions, shift presenter, change duration)." }
                },
                required: ["topicTitle", "severity", "conflictType", "description", "suggestion"]
              }
            },
            tips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "3 general practical agile rules of thumb tailored specifically for this format of meeting."
            }
          },
          required: ["overallRiskScore", "summary", "risks", "tips"]
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) {
      throw new Error("Zero-length response returned from Gemini.");
    }

    const assessmentResult = JSON.parse(jsonText.trim());
    res.json(assessmentResult);
  } catch (err: any) {
    console.error("Gemini Agenda Risk Assessment Error:", err);
    res.status(500).json({ error: err.message || "Failed to perform risk assessment. Please try again." });
  }
});

// Endpoint to interact with Coach Marjan (24/7 instant facilitator consultant)
app.post("/api/ask-marjan", async (req, res) => {
  try {
    const { question, agenda } = req.body;
    if (!question) {
      res.status(400).json({ error: "Missing inquiry question." });
      return;
    }

    const agendaContext = agenda ? `
Current Active Meeting Agenda under discussion:
Title: ${agenda.meetingTitle}
Description: ${agenda.meetingDescription}
Total Duration: ${agenda.totalDurationMinutes} minutes
Stakeholders: ${JSON.stringify(agenda.stakeholders.map((s: any) => `${s.name} (${s.role})`))}
Timeline Slots: ${JSON.stringify(agenda.topics.map((t: any) => `${t.title} (${t.durationMinutes}m) by ${t.presenter}`))}
` : "No agenda is generated yet. Providing helpful advice on how to build high-performance agendas.";

    const textPrompt = `You are Marjan (مرجان), an expert 24/7 corporate coach, agile facilitator, and virtual productivity consultant. You are available day and night to answer questions immediately and directly, without delay or intervention.

${agendaContext}

User's Inquired Question:
"${question}"

Your Response Guidelines:
1. Always maintain the friendly and confident persona of "Marjan", the wise, sharp 24/7 companion.
2. If the user asks in Arabic, reply in polished, clear Arabic. If they ask in English, reply in English.
3. Keep the feedback practical, highly actionable, and professional.
4. Keep it visual and clear with paragraph separators and bullet points if necessary. Avoid extra intro fluff or self-congratulatory AI speak. Solve the problem immediately.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: { text: textPrompt },
      config: {
        systemInstruction: "You are Marjan, a professional 24-hour instant-answering meeting design specialist. You provide concise, direct, helpful training tips and meeting solutions to any workplace problem.",
      }
    });

    const reply = response.text || "No reply generated. Please try again.";
    res.json({ reply });
  } catch (err: any) {
    console.error("Ask Marjan API Error:", err);
    res.status(500).json({ error: err.message || "Failed to get instant consult from Marjan." });
  }
});



// Set up Vite Dev Server or Production Static Asset Server
async function initializeServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite dev server mounted in middleware mode");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log(`Serving static files from ${distPath}`);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server started on port ${PORT}`);
  });
}

initializeServer();
