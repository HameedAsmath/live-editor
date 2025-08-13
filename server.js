// Load environment variables
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const OpenAI = require("openai");

const app = express();
const PORT = 3001;

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Middleware
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.static("public"));

// Create screenshots directory if it doesn't exist
const screenshotsDir = path.join(__dirname, "screenshots");
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir);
}

// Screenshot endpoint
app.post("/api/screenshot", async (req, res) => {
  try {
    const { htmlContent, filename = "screenshot" } = req.body;

    if (!htmlContent) {
      return res.status(400).json({ error: "HTML content is required" });
    }

    // Launch browser
    const browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    // Create new page
    const page = await browser.newPage();

    // Set viewport size
    await page.setViewportSize({ width: 1200, height: 800 });

    // Set content and wait for load
    await page.setContent(htmlContent, { waitUntil: "networkidle" });

    // Wait a bit for any animations or dynamic content
    await page.waitForTimeout(1000);

    // Generate unique filename
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const screenshotPath = path.join(
      screenshotsDir,
      `${filename}-${timestamp}.png`
    );

    // Take screenshot
    await page.screenshot({
      path: screenshotPath,
      fullPage: true,
    });

    // Close browser
    await browser.close();

    // Return success response
    res.json({
      success: true,
      message: "Screenshot captured successfully",
      filename: path.basename(screenshotPath),
      path: screenshotPath,
    });
  } catch (error) {
    console.error("Screenshot error:", error);
    res.status(500).json({
      error: "Failed to capture screenshot",
      details: error.message,
    });
  }
});

// Get screenshots list
app.get("/api/screenshots", (req, res) => {
  try {
    const files = fs
      .readdirSync(screenshotsDir)
      .filter((file) => file.endsWith(".png"))
      .map((file) => ({
        name: file,
        path: `/screenshots/${file}`,
        size: fs.statSync(path.join(screenshotsDir, file)).size,
        created: fs.statSync(path.join(screenshotsDir, file)).birthtime,
      }))
      .sort((a, b) => b.created - a.created);

    res.json({ screenshots: files });
  } catch (error) {
    res.status(500).json({ error: "Failed to get screenshots list" });
  }
});

// Serve screenshots
app.use("/screenshots", express.static(screenshotsDir));

// AI Code Analysis and Generation Endpoints
app.post("/api/ai/analyze", async (req, res) => {
  try {
    const { htmlCode, cssCode, jsCode, prompt, screenshotPath } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    // Build context for AI
    const codeContext = `
HTML Code:
${htmlCode || "No HTML code provided"}

CSS Code:
${cssCode || "No CSS code provided"}

JavaScript Code:
${jsCode || "No JavaScript code provided"}

Screenshot: ${screenshotPath ? "Available" : "Not available"}
`;

    const systemPrompt = `You are an expert frontend developer and UI/UX specialist. Analyze the provided code and user prompt to suggest improvements.

Your task is to:
1. Analyze the current code structure and identify potential issues
2. Understand the user's request from their prompt
3. Provide specific, actionable suggestions for code improvements
4. Focus on UI/UX, layout, styling, and functionality issues

Be specific about what needs to be changed and why.`;

    const userPrompt = `User Request: ${prompt}

Current Code:
${codeContext}

Please analyze this code and provide specific suggestions for improvements based on the user's request.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 1000,
      temperature: 0.3,
    });

    const analysis = completion.choices[0].message.content;

    res.json({
      success: true,
      analysis: analysis,
      suggestions: analysis,
    });
  } catch (error) {
    console.error("AI Analysis error:", error);
    res.status(500).json({
      error: "Failed to analyze code with AI",
      details: error.message,
    });
  }
});

app.post("/api/ai/generate", async (req, res) => {
  try {
    const { htmlCode, cssCode, jsCode, prompt, analysis } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    const systemPrompt = `You are an expert frontend developer. Generate ONLY the specific code changes needed based on the user's request.

IMPORTANT RULES:
1. Return ONLY the code that needs to be CHANGED or ADDED
2. Do NOT return the entire file content unless specifically requested
3. If no changes are needed for a file, return null for that file
4. Return changes in this exact JSON format:
{
  "html": "ONLY the HTML code that needs to be changed/added (or null)",
  "css": "ONLY the CSS code that needs to be changed/added (or null)", 
  "javascript": "ONLY the JavaScript code that needs to be changed/added (or null)",
  "explanation": "brief explanation of what specific changes were made"
}

EXAMPLES OF WHAT TO RETURN:
- User wants "change button color to red": return only ".btn { color: red; }"
- User wants "add a new paragraph": return only "<p>New paragraph text</p>"
- User wants "add hover effect": return only ".btn:hover { transform: scale(1.1); }"
- User wants "add click handler": return only "btn.addEventListener('click', () => { alert('clicked'); });"

DO NOT RETURN:
- Complete HTML files with <!DOCTYPE> unless specifically requested
- Complete CSS files starting with body { unless specifically requested
- Complete JavaScript files unless specifically requested

Only return the specific changes needed.`;

    const userPrompt = `User Request: ${prompt}

Current Code:
HTML: ${htmlCode || "No HTML code"}
CSS: ${cssCode || "No CSS code"}
JavaScript: ${jsCode || "No JavaScript code"}

Analysis: ${analysis || "No analysis provided"}

Generate ONLY the specific code changes needed. Return only the JSON response with the changes.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 2000,
      temperature: 0.2,
    });

    const response = completion.choices[0].message.content;

    // Try to parse the JSON response
    let generatedCode;
    try {
      generatedCode = JSON.parse(response);
    } catch (parseError) {
      // If parsing fails, return the raw response
      generatedCode = {
        html: null,
        css: null,
        javascript: null,
        explanation: "Failed to parse AI response",
        rawResponse: response,
      };
    }

    res.json({
      success: true,
      generatedCode: generatedCode,
    });
  } catch (error) {
    console.error("AI Generation error:", error);
    res.status(500).json({
      error: "Failed to generate code with AI",
      details: error.message,
    });
  }
});

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "Screenshot server is running" });
});

app.listen(PORT, () => {
  console.log(`🚀 Screenshot server running on http://localhost:${PORT}`);
  console.log(`📸 Screenshots will be saved to: ${screenshotsDir}`);
});
