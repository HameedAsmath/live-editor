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

    // Enhanced retry detection and parsing
    const isRetry = prompt.includes("PREVIOUS ATTEMPT FAILED");
    let retryLevel = 0;
    let modelToUse = "gpt-4o";
    let temperature = 0.2;
    let verificationIssues = [];
    let verificationSuggestions = [];

    if (isRetry) {
      // Extract retry level
      const retryMatch = prompt.match(/Attempt\s+(\d+)/i);
      retryLevel = retryMatch ? parseInt(retryMatch[1], 10) : 1;

      // Extract verification issues and suggestions
      const issuesMatch = prompt.match(
        /ISSUES IDENTIFIED:\s*([\s\S]*?)(?=SUGGESTIONS FOR IMPROVEMENT:|$)/i
      );
      if (issuesMatch) {
        verificationIssues = issuesMatch[1]
          .split("\n")
          .filter((line) => line.trim().startsWith("-"))
          .map((line) => line.trim().substring(1).trim())
          .filter((issue) => issue.length > 0);
      }

      const suggestionsMatch = prompt.match(
        /SUGGESTIONS FOR IMPROVEMENT:\s*([\s\S]*?)(?=EXAMPLE:|$)/i
      );
      if (suggestionsMatch) {
        verificationSuggestions = suggestionsMatch[1]
          .split("\n")
          .filter((line) => line.trim().startsWith("-"))
          .map((line) => line.trim().substring(1).trim())
          .filter((suggestion) => suggestion.length > 0);
      }

      // Escalate model and temperature based on retry level
      if (retryLevel >= 3) {
        modelToUse = "o1-preview";
        temperature = 0.05; // Very low temperature for maximum determinism
      } else if (retryLevel >= 2) {
        temperature = 0.1; // Low temperature for retries
      } else {
        temperature = 0.15; // Slightly lower than initial
      }
    }

    // Enhanced escalation strategy
    const escalationInstructions = isRetry
      ? `
🚨 RETRY MODE ACTIVATED (Level ${retryLevel}) 🚨

PREVIOUS VERIFICATION FAILED - ESCALATION REQUIRED:

Verification Issues Found:
${
  verificationIssues.length > 0
    ? verificationIssues.map((issue) => `• ${issue}`).join("\n")
    : "• No specific issues identified"
}

Verification Suggestions:
${
  verificationSuggestions.length > 0
    ? verificationSuggestions.map((suggestion) => `• ${suggestion}`).join("\n")
    : "• No specific suggestions provided"
}

ESCALATION STRATEGY BY RETRY LEVEL:

Level 1 (First Retry):
• Ensure HTML DOM structure physically places elements in correct order
• Use more specific CSS selectors (e.g., .container .btn instead of .btn)
• Add explicit vertical spacing (margin-top: 20px, margin-bottom: 20px)
• Increase element visibility with larger padding and font sizes
• Use !important declarations for critical positioning styles

Level 2 (Second Retry):
• Add inline styles directly to HTML elements for guaranteed override
• Use bright, contrasting colors (background: yellow, border: 3px solid red)
• Increase element size significantly (padding: 20px, font-size: 18px)
• Add debug borders and shadows for maximum visibility
• Restructure HTML if necessary to ensure correct positioning

Level 3+ (Advanced Retry):
• Complete HTML restructuring to guarantee correct placement
• Combine inline styles + CSS rules + !important declarations
• Use extreme visual indicators (background: lime, border: 5px dashed red)
• Add large spacing (margin-top: 40px, margin-bottom: 40px)
• Overcorrect positioning and styling to make changes undeniable
• Add temporary debug classes with bright colors and large text

CRITICAL RETRY REQUIREMENTS:
1. Address EVERY issue listed above explicitly
2. Make changes more visually obvious than the previous attempt
3. Use physical HTML restructuring when positioning is critical
4. Override ALL conflicting styles with stronger specificity or inline styles
5. Ensure elements are immediately visible without any user interaction
6. Return complete, working code that preserves all original functionality
7. If positioning is requested ("below", "above", etc.), guarantee it with both HTML structure AND CSS enforcement

POSITIONING ENFORCEMENT:
• "Below" = Element comes AFTER in DOM order + display: block + margin-top
• "Above" = Element comes BEFORE in DOM order + display: block + margin-bottom  
• "Beside" = Use flexbox or inline-block with proper spacing
• "Center" = Use flexbox with justify-content: center and align-items: center

STYLE OVERRIDE STRATEGY:
1. Inline styles (highest priority)
2. More specific CSS selectors
3. !important declarations
4. Restructure HTML if CSS conflicts persist
`
      : "";

    const systemPrompt = `
You are an expert frontend developer who modifies existing HTML, CSS, and JavaScript to fulfill UI change requests with 100% accuracy.

CORE PRINCIPLES:
1. Always start with the provided code and modify it systematically
2. Implement requests exactly as described with maximum visual clarity
3. Ensure all changes are immediately visible without user interaction
4. Use physical HTML restructuring when positioning is critical
5. Override conflicting styles using specificity hierarchy or inline styles
6. Maintain all existing functionality unless explicitly requested to remove
7. Always return complete, working HTML, CSS, and JavaScript files

POSITIONING RULES:
• "Below" = Element must come AFTER in DOM order + display: block + margin-top
• "Above" = Element must come BEFORE in DOM order + display: block + margin-bottom
• "Beside" = Use flexbox or inline-block with proper horizontal spacing
• "Center" = Use flexbox with justify-content: center and align-items: center
• "Left/Right" = Use flexbox with justify-content: flex-start/flex-end

STYLE OVERRIDE HIERARCHY:
1. Inline styles (style="...") - Highest priority
2. More specific CSS selectors (e.g., .container .btn vs .btn)
3. !important declarations for critical styles
4. HTML restructuring if CSS conflicts persist

VISIBILITY ENFORCEMENT:
• Use contrasting colors and clear visual indicators
• Ensure adequate padding, margins, and font sizes
• Add borders or shadows when needed for clarity
• Make interactive elements clearly clickable

${escalationInstructions}

OUTPUT FORMAT:
Return ONLY valid JSON in this exact format:
{
  "html": "COMPLETE UPDATED HTML WITH ALL CHANGES",
  "css": "COMPLETE UPDATED CSS WITH ALL STYLES", 
  "javascript": "COMPLETE UPDATED JAVASCRIPT WITH ALL FUNCTIONALITY",
  "explanation": "Brief explanation of what was changed and why"
}

CRITICAL: Ensure the JSON is properly formatted and all three code sections are complete and functional.
`;

    const userPrompt = `
USER REQUEST: ${prompt}

EXISTING CODE TO MODIFY:
HTML: ${htmlCode || "No HTML code provided"}
CSS: ${cssCode || "No CSS code provided"} 
JavaScript: ${jsCode || "No JavaScript code provided"}

ANALYSIS CONTEXT: ${analysis || "No analysis provided"}

${
  isRetry
    ? `
RETRY CONTEXT:
This is retry attempt #${retryLevel}. Previous attempts failed verification.
Issues to address: ${verificationIssues.join(", ") || "None specified"}
Suggestions to follow: ${verificationSuggestions.join(", ") || "None specified"}

IMPORTANT: Make the requested changes more prominent and visible than previous attempts.
`
    : ""
}

TASK: Modify the above code according to the user request, following all specified rules and escalation strategy.
`;

    console.log(
      `🤖 AI Generation - Model: ${modelToUse}, Temperature: ${temperature}, Retry Level: ${retryLevel}`
    );

    const completion = await openai.chat.completions.create({
      model: modelToUse,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 2500, // Increased for more detailed responses
      temperature,
    });

    const response = completion.choices[0].message.content;

    // Enhanced JSON parsing with better error handling
    let generatedCode;
    try {
      // First attempt: direct JSON parsing
      generatedCode = JSON.parse(response);
    } catch (parseError) {
      try {
        // Second attempt: extract JSON from markdown code blocks
        const jsonMatch = response.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
        if (jsonMatch) {
          generatedCode = JSON.parse(jsonMatch[1]);
        } else {
          // Third attempt: find JSON between curly braces
          const jsonStart = response.indexOf("{");
          const jsonEnd = response.lastIndexOf("}");
          if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
            const jsonString = response.substring(jsonStart, jsonEnd + 1);
            generatedCode = JSON.parse(jsonString);
          } else {
            throw new Error("No valid JSON found in response");
          }
        }
      } catch (extractError) {
        console.error("JSON parsing failed:", extractError);
        console.error("Raw response:", response);

        // Create a fallback response with the raw content
        generatedCode = {
          html: null,
          css: null,
          javascript: null,
          explanation: "Failed to parse AI response - JSON format error",
          rawResponse: response,
          parseError: extractError.message,
        };
      }
    }

    // Validate that we have the required fields
    if (
      !generatedCode.html ||
      !generatedCode.css ||
      !generatedCode.javascript
    ) {
      console.warn("Generated code missing required fields:", {
        hasHtml: !!generatedCode.html,
        hasCss: !!generatedCode.css,
        hasJs: !!generatedCode.javascript,
      });
    }

    res.json({
      success: true,
      generatedCode,
      retryInfo: isRetry
        ? {
            level: retryLevel,
            model: modelToUse,
            temperature,
            issues: verificationIssues,
            suggestions: verificationSuggestions,
          }
        : null,
    });
  } catch (error) {
    console.error("AI Generation error:", error);
    res.status(500).json({
      error: "Failed to generate code with AI",
      details: error.message,
    });
  }
});

// Helper function to execute test steps with Playwright (NO per-step screenshots)
async function executeTestStep(page, step, screenshotsDir) {
  const result = {
    step: step,
    success: false,
    error: null,
    screenshots: {},
    logs: [],
    evidence: {},
  };

  try {
    const { action, selector, expected, details } = step;

    // NO per-step screenshots - we only take initial and final screenshots

    // Execute the action
    switch (action) {
      case "click":
        if (expected === "alert") {
          // Setup dialog listener before clicking
          let dialogMessage = null;
          page.once("dialog", async (dialog) => {
            dialogMessage = dialog.message();
            await dialog.accept();
          });

          await page.click(selector, { timeout: 5000 });
          await page.waitForTimeout(500);

          result.evidence.dialogMessage = dialogMessage;
          result.success =
            dialogMessage !== null &&
            (!details?.message || dialogMessage.includes(details.message));
          if (!result.success) {
            result.error = `Expected alert with message "${
              details?.message || "any"
            }", got: ${dialogMessage || "no alert"}`;
          }
        } else if (expected === "theme-change") {
          // Capture DOM state before
          const beforeState = await page.evaluate(() => {
            return {
              bodyClass: document.body.className,
              bodyBg: window.getComputedStyle(document.body).backgroundColor,
              bodyColor: window.getComputedStyle(document.body).color,
            };
          });

          await page.click(selector, { timeout: 5000 });
          await page.waitForTimeout(500);

          // Capture DOM state after
          const afterState = await page.evaluate(() => {
            return {
              bodyClass: document.body.className,
              bodyBg: window.getComputedStyle(document.body).backgroundColor,
              bodyColor: window.getComputedStyle(document.body).color,
            };
          });

          result.evidence = { beforeState, afterState };
          result.success =
            JSON.stringify(beforeState) !== JSON.stringify(afterState);
          if (!result.success) {
            result.error = "No theme change detected after click";
          }
        } else if (expected === "remove-element") {
          // Check if element exists before
          const beforeExists = await page.$(
            details?.targetSelector || selector
          );

          await page.click(selector, { timeout: 5000 });
          await page.waitForTimeout(500);

          // Check if element exists after
          const afterExists = await page.$(details?.targetSelector || selector);

          result.evidence = {
            beforeExists: !!beforeExists,
            afterExists: !!afterExists,
          };
          result.success = beforeExists && !afterExists;
          if (!result.success) {
            result.error = `Element ${
              details?.targetSelector || selector
            } was not removed`;
          }
        } else {
          // Generic click
          await page.click(selector, { timeout: 5000 });
          await page.waitForTimeout(500);
          result.success = true;
        }
        break;

      case "type":
        await page.type(selector, details?.text || "");
        await page.waitForTimeout(500);
        const inputValue = await page.$eval(selector, (el) => el.value);
        result.evidence.inputValue = inputValue;
        result.success = inputValue === (details?.text || "");
        break;

      case "check":
        if (expected === "element-exists") {
          const element = await page.$(selector);
          result.success = !!element;
          if (!result.success) {
            result.error = `Element ${selector} not found`;
          }
        } else if (expected === "element-not-exists") {
          const element = await page.$(selector);
          result.success = !element;
          if (!result.success) {
            result.error = `Element ${selector} should not exist but was found`;
          }
        } else if (expected === "text-content") {
          const textContent = await page.$eval(
            selector,
            (el) => el.textContent
          );
          result.evidence.textContent = textContent;
          result.success =
            textContent && textContent.includes(details?.text || "");
          if (!result.success) {
            result.error = `Expected text "${details?.text}", got "${textContent}"`;
          }
        } else if (expected === "style") {
          const style = await page.$eval(
            selector,
            (el, prop) => {
              return window.getComputedStyle(el).getPropertyValue(prop);
            },
            details?.property
          );
          result.evidence.style = { [details?.property]: style };
          result.success = style === details?.value;
          if (!result.success) {
            result.error = `Expected ${details?.property} to be "${details?.value}", got "${style}"`;
          }
        }
        break;

      case "wait":
        await page.waitForTimeout(details?.duration || 1000);
        result.success = true;
        break;

      default:
        result.error = `Unknown action: ${action}`;
    }

    // NO after screenshots - we only take initial and final screenshots
  } catch (error) {
    result.error = error.message;
    result.success = false;
  }

  return result;
}

// Automated UI Verification Endpoint with Dynamic AI-Generated Test Plans
app.post("/api/ai/verify", async (req, res) => {
  try {
    const { htmlContent, prompt, screenshotPath } = req.body;

    if (!htmlContent || !prompt) {
      return res.status(400).json({
        error: "HTML content and prompt are required",
      });
    }

    console.log("🔍 Dynamic Verification Started for:", prompt);

    // Step 1: Ask AI to generate a structured test plan
    const testPlanSystemPrompt = `You are an expert QA automation engineer. Your task is to analyze a user's UI change request AND the actual HTML code to generate a structured JSON test plan with ACCURATE selectors.

CRITICAL: You will receive the actual HTML content. Analyze it to find the correct selectors before generating the test plan.

IMPORTANT: Generate a test plan with specific steps to verify the user's request. Each step should have:
- action: "click" | "type" | "check" | "wait"
- selector: CSS selector for the element (MUST match actual HTML elements)
- expected: what should happen ("alert" | "theme-change" | "remove-element" | "element-exists" | "element-not-exists" | "text-content" | "style")
- details: additional parameters (message, text, targetSelector, property, value, duration)

NOTE: Do NOT include "screenshots" in details - screenshots are handled automatically (initial and final only).

AVAILABLE ACTIONS:
1. click: Click an element
   - expected: "alert" (check for alert dialog)
   - expected: "theme-change" (check for DOM/style changes)
   - expected: "remove-element" (check if element gets removed)
   
2. type: Type text into an input
   - details.text: text to type
   
3. check: Verify element state
   - expected: "element-exists" (element should exist)
   - expected: "element-not-exists" (element should not exist)
   - expected: "text-content" (check text content)
   
4. wait: Wait for duration
   - details.duration: milliseconds

IMPORTANT: For theme toggles, do NOT check specific CSS values (colors, backgrounds). 
Instead, rely on "theme-change" detection which compares DOM state before/after click.
Avoid "style" checks as they're too strict (hex vs rgb, shorthand vs computed values).

EXAMPLE 1 - Alert Button:
User: "add a button that shows an alert saying Hello"
HTML: <button class="alert-btn" onclick="alert('Hello')">Show Alert</button>

Analysis:
- Found button with class "alert-btn"
- Button text contains "Alert"
- Has onclick handler with alert

Output: {
  "steps": [
    {
      "action": "check",
      "selector": "button.alert-btn",
      "expected": "element-exists",
      "details": {}
    },
    {
      "action": "click",
      "selector": "button.alert-btn",
      "expected": "alert",
      "details": { "message": "Hello" }
    }
  ]
}

EXAMPLE 2 - Theme Toggle (GOOD - Simple):
User: "add a theme toggle button"
HTML: <button class="theme-btn">Toggle Theme</button>

Analysis:
- Found button with class "theme-btn"
- For theme toggles, only check: button exists + theme changes
- DO NOT check specific CSS colors (too strict, will fail)

Output: {
  "steps": [
    {
      "action": "check",
      "selector": "button.theme-btn",
      "expected": "element-exists",
      "details": {}
    },
    {
      "action": "click",
      "selector": "button.theme-btn",
      "expected": "theme-change",
      "details": {}
    }
  ]
}

EXAMPLE 3 - Delete Button:
User: "add a delete button that removes the heading"
HTML: <button class="delete-btn">Delete</button><h1>My Heading</h1>

Output: {
  "steps": [
    {
      "action": "check",
      "selector": "h1",
      "expected": "element-exists",
      "details": {}
    },
    {
      "action": "click",
      "selector": "button.delete-btn",
      "expected": "remove-element",
      "details": { "targetSelector": "h1" }
    }
  ]
}

Return ONLY valid JSON in this format:
{
  "steps": [
    {
      "action": "...",
      "selector": "...",
      "expected": "...",
      "details": { ... }
    }
  ]
}`;

    const testPlanUserPrompt = `USER REQUEST: "${prompt}"

ACTUAL HTML CONTENT TO ANALYZE:
${htmlContent}

CRITICAL INSTRUCTIONS - READ THE HTML CAREFULLY:
1. **ANALYZE THE ACTUAL HTML** - Look at the provided HTML and find the real selectors
2. **MATCH SELECTORS TO HTML** - Your selectors MUST exist in the provided HTML
3. **Selector Priority:**
   - First choice: IDs if available (e.g., "button#theme-toggle")
   - Second choice: Classes (e.g., "button.theme-btn", ".btn")
   - Third choice: Generic tags (e.g., "button") - only if there's only ONE such element
4. **For theme toggle buttons specifically:**
   - Look in the HTML for buttons containing "theme", "dark", "light", "toggle" in their class, id, or nearby text
   - Check buttons near the end of the HTML (recently added)
   - Common patterns: id="theme-toggle", class="theme-btn", class="dark-mode-toggle"
5. **Verification approach:**
   - Don't assume IDs/classes - READ them from the HTML
   - If uncertain about selector, use a more generic one like ".btn" or "button"
   - Test plans should be simple and realistic

**DOUBLE-CHECK:** Before generating the test plan, verify each selector you choose actually exists in the HTML above!`;

    console.log("🤖 Generating test plan from AI...");
    console.log("📄 HTML length:", htmlContent.length, "characters");
    const testPlanCompletion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: testPlanSystemPrompt },
        { role: "user", content: testPlanUserPrompt },
      ],
      max_tokens: 2000,
      temperature: 0.1, // Lower temperature for more accurate selector matching
    });

    const testPlanResponse = testPlanCompletion.choices[0].message.content;

    // Parse the test plan JSON
    let testPlan;
    try {
      testPlan = JSON.parse(testPlanResponse);
    } catch (parseError) {
      // Try to extract JSON from markdown
      const jsonMatch = testPlanResponse.match(
        /```(?:json)?\s*(\{[\s\S]*?\})\s*```/
      );
      if (jsonMatch) {
        testPlan = JSON.parse(jsonMatch[1]);
      } else {
        const jsonStart = testPlanResponse.indexOf("{");
        const jsonEnd = testPlanResponse.lastIndexOf("}");
        if (jsonStart !== -1 && jsonEnd !== -1) {
          testPlan = JSON.parse(
            testPlanResponse.substring(jsonStart, jsonEnd + 1)
          );
        } else {
          throw new Error("Failed to parse test plan JSON");
        }
      }
    }

    console.log("📋 Test Plan Generated:", JSON.stringify(testPlan, null, 2));

    // Step 2: Execute the test plan with Playwright
    const browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const page = await browser.newPage();
    await page.setViewportSize({ width: 1200, height: 800 });

    // Capture console logs
    const consoleLogs = [];
    page.on("console", (msg) => {
      consoleLogs.push({
        type: msg.type(),
        text: msg.text(),
      });
    });

    await page.setContent(htmlContent, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);

    // Take initial screenshot (BEFORE any changes)
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const initialScreenshotFilename = `verification-initial-${timestamp}.png`;
    const initialScreenshotPath = path.join(
      screenshotsDir,
      initialScreenshotFilename
    );
    console.log("📸 Taking INITIAL screenshot (before changes)...");
    await page.screenshot({ path: initialScreenshotPath, fullPage: true });

    // Execute ALL test steps (NO per-step screenshots)
    console.log("⚡ Executing ALL test steps without screenshots...");
    const stepResults = [];
    for (const step of testPlan.steps || []) {
      console.log(
        `  🔧 Step ${stepResults.length + 1}: ${step.action} on ${
          step.selector
        }`
      );
      const result = await executeTestStep(page, step, screenshotsDir);
      stepResults.push(result);
      console.log(
        `  ${result.success ? "✅" : "❌"} Result: ${
          result.success ? "PASS" : `FAIL - ${result.error}`
        }`
      );
    }

    // Take final screenshot (AFTER all changes applied)
    const finalScreenshotFilename = `verification-final-${timestamp}.png`;
    const finalScreenshotPath = path.join(
      screenshotsDir,
      finalScreenshotFilename
    );
    console.log("📸 Taking FINAL screenshot (after all changes)...");
    await page.screenshot({ path: finalScreenshotPath, fullPage: true });
    console.log(`✅ Captured 2 screenshots: initial + final`);

    await browser.close();

    // Step 3: ALWAYS send final screenshot to AI for visual confirmation
    const allStepsSuccess = stepResults.every((r) => r.success);
    let aiVisualVerification = null;

    console.log(
      "🔍 Requesting AI visual confirmation with FINAL screenshot..."
    );

    // Read the final screenshot (after ALL changes applied)
    const imageBuffer = fs.readFileSync(finalScreenshotPath);
    const base64Image = imageBuffer.toString("base64");

    const visualVerificationPrompt = `You are a UI verification expert analyzing a FINAL screenshot to determine if the user's request was successfully implemented.

USER'S REQUEST: "${prompt}"

CONTEXT: The screenshot below shows the UI in its FINAL STATE after the requested changes were applied. Your job is to visually verify if the changes are present and correct.

CRITICAL INSTRUCTIONS:
1. Look ONLY at what you can SEE in this screenshot
2. Ignore any technical/programmatic test results
3. Focus on whether the UI LOOKS correct and functional
4. For theme toggles: Check if the button exists and the theme appears to be working
5. Be practical - if it LOOKS right, it probably IS right

WHAT TO VERIFY:
- Is the requested UI element/feature visible in the screenshot?
- Does it appear to be functioning as intended?
- Does the visual appearance match what was requested?
- Are there any obvious visual bugs or issues?

EXAMPLES:
- "Add a dark mode toggle" → Is there a visible button that appears to toggle theme?
- "Add a delete button" → Is there a delete button visible?
- "Change button color to blue" → Does the button appear blue?

Return JSON:
{
  "success": true,  // true if you can SEE the requested changes working
  "confidence": 95,  // 0-100, how certain you are
  "verification": "What you observed in the screenshot",
  "issues": [],  // Only visual issues you can see
  "suggestions": []  // Only if there are visible problems
}

IMPORTANT: Set "success": true if the screenshot shows the feature working correctly, even if programmatic tests failed due to technical details (CSS format mismatches, etc.)`;

    try {
      const visualCompletion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: visualVerificationPrompt },
              {
                type: "image_url",
                image_url: { url: `data:image/png;base64,${base64Image}` },
              },
            ],
          },
        ],
        max_tokens: 1000,
        temperature: 0.1,
      });

      const visualResponse = visualCompletion.choices[0].message.content;

      // Parse AI visual verification
      try {
        aiVisualVerification = JSON.parse(visualResponse);
      } catch {
        const jsonMatch = visualResponse.match(
          /```(?:json)?\s*(\{[\s\S]*?\})\s*```/
        );
        if (jsonMatch) {
          aiVisualVerification = JSON.parse(jsonMatch[1]);
        } else {
          const jsonStart = visualResponse.indexOf("{");
          const jsonEnd = visualResponse.lastIndexOf("}");
          if (jsonStart !== -1 && jsonEnd !== -1) {
            aiVisualVerification = JSON.parse(
              visualResponse.substring(jsonStart, jsonEnd + 1)
            );
          }
        }
      }
    } catch (error) {
      console.error("AI visual verification failed:", error);
      // Continue without visual verification if it fails
      aiVisualVerification = null;
    }

    // Step 4: Build final response - Prioritize visual verification
    // If AI visual verification has high confidence (>80%), trust it over strict programmatic checks
    let overallSuccess;
    if (aiVisualVerification && aiVisualVerification.confidence >= 80) {
      // Trust AI visual verification with high confidence
      overallSuccess = aiVisualVerification.success;
      console.log(
        `🎯 Using AI visual verification (${
          aiVisualVerification.confidence
        }% confidence): ${overallSuccess ? "PASS" : "FAIL"}`
      );
    } else {
      // Fall back to programmatic checks
      overallSuccess =
        allStepsSuccess && (aiVisualVerification?.success ?? true);
      console.log(
        `🔧 Using programmatic checks: ${overallSuccess ? "PASS" : "FAIL"}`
      );
    }

    const verificationSummary = `Verification ${
      overallSuccess ? "PASSED" : "FAILED"
    }: ${stepResults.filter((r) => r.success).length}/${
      stepResults.length
    } steps successful (AI confidence: ${
      aiVisualVerification?.confidence || 0
    }%)`;

    res.json({
      success: true,
      verification: {
        success: overallSuccess,
        confidence:
          aiVisualVerification?.confidence || (allStepsSuccess ? 85 : 30),
        verification: aiVisualVerification?.verification || verificationSummary,
        issues:
          aiVisualVerification?.issues ||
          stepResults.filter((r) => !r.success).map((r) => r.error),
        suggestions: aiVisualVerification?.suggestions || [],
      },
      results: stepResults,
      verificationSummary,
      testPlan,
      screenshots: {
        initial: initialScreenshotFilename,
        final: finalScreenshotFilename,
      },
      consoleLogs,
    });
  } catch (error) {
    console.error("AI Verification error:", error);
    res.status(500).json({
      error: "Failed to verify UI changes with AI",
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
