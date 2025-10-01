import React, { useState, useEffect } from "react";
import Editor from "@monaco-editor/react";
import "./App.css";

function App() {
  const [htmlCode, setHtmlCode] = useState(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Live Preview</title>
</head>
<body>
    <div class="container">
        <h1>Welcome to Live Editor</h1>
        <p>Start coding and see the live preview on the right!</p>
        <button class="btn">Click me!</button>
    </div>
</body>
</html>`);

  const [cssCode, setCssCode] = useState(`body {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    margin: 0;
    padding: 20px;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    min-height: 100vh;
}

.container {
    max-width: 800px;
    margin: 0 auto;
    background: white;
    padding: 40px;
    border-radius: 10px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.1);
    text-align: center;
}

h1 {
    color: #2c3e50;
    margin-bottom: 20px;
}

p {
    color: #7f8c8d;
    font-size: 18px;
    line-height: 1.6;
    margin-bottom: 30px;
}

.btn {
    background: linear-gradient(45deg, #3498db, #2980b9);
    color: white;
    border: none;
    padding: 12px 30px;
    font-size: 16px;
    border-radius: 25px;
    cursor: pointer;
    transition: all 0.3s ease;
    box-shadow: 0 4px 15px rgba(52, 152, 219, 0.3);
}

.btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(52, 152, 219, 0.4);
}`);

  const [jsCode, setJsCode] = useState(`// JavaScript code
document.addEventListener('DOMContentLoaded', function() {
    const btn = document.querySelector('.btn');
    
    btn.addEventListener('click', function() {
        alert('Hello from JavaScript! 🚀');
        this.style.background = 'linear-gradient(45deg, #e74c3c, #c0392b)';
        
        setTimeout(() => {
            this.style.background = 'linear-gradient(45deg, #3498db, #2980b9)';
        }, 1000);
    });
});`);

  const [activeTab, setActiveTab] = useState("html");
  const [previewContent, setPreviewContent] = useState("");
  const [isCapturing, setIsCapturing] = useState(false);
  const [screenshotStatus, setScreenshotStatus] = useState("");
  const [screenshots, setScreenshots] = useState([]);

  // AI-related state
  const [aiPrompt, setAiPrompt] = useState("");
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [aiGeneratedCode, setAiGeneratedCode] = useState(null);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [latestScreenshot, setLatestScreenshot] = useState("");

  // Automated feedback loop state
  const [isAutoVerification, setIsAutoVerification] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [maxRetries] = useState(5);
  const [verificationStatus, setVerificationStatus] = useState("");
  const [verificationResult, setVerificationResult] = useState(null);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState(""); // "success", "error", "info"
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    const fullHtml = htmlCode.replace(
      "</head>",
      `<style>${cssCode}</style></head>`
    );
    const htmlWithScript = fullHtml.replace(
      "</body>",
      `<script>${jsCode}</script></body>`
    );
    setPreviewContent(htmlWithScript);
  }, [htmlCode, cssCode, jsCode]);

  const handleEditorChange = (value, language) => {
    switch (language) {
      case "html":
        setHtmlCode(value);
        break;
      case "css":
        setCssCode(value);
        break;
      case "javascript":
        setJsCode(value);
        break;
      default:
        break;
    }
  };

  const getLanguage = () => {
    switch (activeTab) {
      case "html":
        return "html";
      case "css":
        return "css";
      case "javascript":
        return "javascript";
      default:
        return "html";
    }
  };

  const getValue = () => {
    switch (activeTab) {
      case "html":
        return htmlCode;
      case "css":
        return cssCode;
      case "javascript":
        return jsCode;
      default:
        return htmlCode;
    }
  };

  const captureScreenshot = async () => {
    if (!previewContent) {
      setScreenshotStatus("No content to capture");
      return;
    }

    setIsCapturing(true);
    setScreenshotStatus("Capturing screenshot...");

    try {
      const response = await fetch("http://localhost:3001/api/screenshot", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          htmlContent: previewContent,
          filename: "preview",
        }),
      });

      const result = await response.json();

      if (result.success) {
        setScreenshotStatus(`Screenshot saved: ${result.filename}`);
        // Refresh screenshots list
        fetchScreenshots();
        setLatestScreenshot(result.screenshotPath);
      } else {
        setScreenshotStatus(`Error: ${result.error}`);
      }
    } catch (error) {
      setScreenshotStatus(`Error: ${error.message}`);
    } finally {
      setIsCapturing(false);
    }
  };

  const fetchScreenshots = async () => {
    try {
      const response = await fetch("http://localhost:3001/api/screenshots");
      const result = await response.json();
      setScreenshots(result.screenshots || []);
    } catch (error) {
      console.error("Failed to fetch screenshots:", error);
    }
  };

  // AI Functions
  const analyzeWithAI = async () => {
    if (!aiPrompt.trim()) {
      alert("Please enter a prompt for AI analysis");
      return;
    }

    setIsAiProcessing(true);
    setAiAnalysis("");

    try {
      const response = await fetch("http://localhost:3001/api/ai/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          htmlCode,
          cssCode,
          jsCode,
          prompt: aiPrompt,
          screenshotPath: latestScreenshot,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setAiAnalysis(result.analysis);
      } else {
        setAiAnalysis(`Error: ${result.error}`);
      }
    } catch (error) {
      setAiAnalysis(`Error: ${error.message}`);
    } finally {
      setIsAiProcessing(false);
    }
  };

  const generateCodeWithAI = async () => {
    if (!aiPrompt.trim()) {
      alert("Please enter a prompt for code generation");
      return;
    }

    setIsAiProcessing(true);
    setAiGeneratedCode(null);

    // Create an enhanced generation prompt
    const enhancedPrompt = createEnhancedGenerationPrompt(aiPrompt);

    try {
      const response = await fetch("http://localhost:3001/api/ai/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          htmlCode,
          cssCode,
          jsCode,
          prompt: enhancedPrompt,
          analysis: aiAnalysis,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setAiGeneratedCode(result.generatedCode);

        // Log retry information if available
        if (result.retryInfo) {
          console.log("🔄 Retry Info:", result.retryInfo);
          showToastNotification(
            `🔄 Retry ${result.retryInfo.level} - Using ${result.retryInfo.model} (temp: ${result.retryInfo.temperature})`,
            "info"
          );
        }
      } else {
        setAiGeneratedCode({ explanation: `Error: ${result.error}` });
      }
    } catch (error) {
      setAiGeneratedCode({ explanation: `Error: ${error.message}` });
    } finally {
      setIsAiProcessing(false);
    }
  };

  const applyGeneratedCode = () => {
    if (!aiGeneratedCode) return;

    // Apply complete code replacement
    if (aiGeneratedCode.html) {
      setHtmlCode(aiGeneratedCode.html);
    }
    if (aiGeneratedCode.css) {
      setCssCode(aiGeneratedCode.css);
    }
    if (aiGeneratedCode.javascript) {
      setJsCode(aiGeneratedCode.javascript);
    }

    // Clear AI state after applying
    setAiGeneratedCode(null);
    setAiAnalysis("");
    setAiPrompt("");
    setShowAiPanel(false);
  };

  // Fetch screenshots on component mount
  useEffect(() => {
    fetchScreenshots();
  }, []);

  // Toast notification functions
  const showToastNotification = (message, type = "info") => {
    setToastMessage(message);
    setToastType(type);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 5000);
  };

  const hideToast = () => {
    setShowToast(false);
  };

  // Enhanced prompt engineering functions
  const createEnhancedGenerationPrompt = (userPrompt) => {
    return `UI IMPLEMENTATION REQUEST:
User Request: "${userPrompt}"

WORKFLOW: This is the CODE GENERATION step. You need to modify the existing code to implement the user's request.

IMPLEMENTATION REQUIREMENTS:
1. Make the requested changes clearly visible and prominent
2. Ensure proper positioning, alignment, and visual hierarchy
3. Use appropriate styling, colors, and visual effects
4. Maintain clean and professional design standards
5. Ensure all interactive elements are functional and well-styled
6. Consider user experience and visual consistency

EXAMPLE: If user requests "add an About me button below the Click me button", you should:
- Add a new button element in the HTML after the existing "Click me!" button
- Style it consistently with the existing button
- Position it vertically below the "Click me!" button
- Make it clearly visible and functional

SPECIFIC REQUEST:
${userPrompt}

Please implement the above requirements by modifying the existing code. Return complete updated HTML, CSS, and JavaScript files with your changes applied.`;
  };

  const createEnhancedVerificationPrompt = (userPrompt) => {
    return `VERIFY UI CHANGES:
Original Request: "${userPrompt}"

WORKFLOW: This is the VERIFICATION step. You need to analyze the screenshot to check if the user's request has been successfully implemented.

VERIFICATION FOCUS:
- Check if the requested UI elements are present and visible
- Verify correct positioning, alignment, and layout
- Confirm proper styling, colors, fonts, and visual effects
- Ensure interactive elements (buttons, links) are functional
- Validate content accuracy and text display
- Assess overall visual consistency and user experience

EXAMPLE: If user requested "add an About me button below the Click me button", you should verify:
- Is there an "About me" button visible in the screenshot?
- Is it positioned below the "Click me!" button (not beside it)?
- Does it have proper styling and is clearly visible?
- Are both buttons properly aligned and styled consistently?

SPECIFIC REQUIREMENTS TO VERIFY:
${userPrompt}

Please analyze the screenshot and verify if all the above requirements have been successfully implemented in the UI. Be very specific about what you see and whether it matches the user's request.`;
  };

  const createRetryPrompt = (
    originalPrompt,
    verificationResult,
    currentRetry,
    maxRetries
  ) => {
    return `UI IMPROVEMENT REQUEST:
Original Request: "${originalPrompt}"

WORKFLOW: This is a RETRY attempt because the previous code generation failed verification. You need to fix the issues and generate improved code.

PREVIOUS ATTEMPT FAILED (Attempt ${currentRetry}/${maxRetries}):
Verification Result: ${verificationResult.verification}
Confidence: ${verificationResult.confidence}%

ISSUES IDENTIFIED:
${
  verificationResult.issues?.map((issue) => `- ${issue}`).join("\n") ||
  "- No specific issues identified"
}

SUGGESTIONS FOR IMPROVEMENT:
${
  verificationResult.suggestions
    ?.map((suggestion) => `- ${suggestion}`)
    .join("\n") || "- No specific suggestions provided"
}

EXAMPLE: If the original request was "add an About me button below the Click me button" and verification failed because:
- The button was positioned beside instead of below
- The button was not visible enough
- The styling was inconsistent

Then you should:
- Ensure the "About me" button is positioned vertically below the "Click me!" button
- Make the button more prominent with better styling
- Use consistent styling with the existing button
- Add proper spacing between the buttons

IMPROVEMENT INSTRUCTIONS:
1. Take the existing code and modify it to address the identified issues
2. Make the requested changes more prominent and clearly visible
3. Ensure proper positioning, styling, and visual hierarchy
4. Focus on making elements stand out and be easily identifiable
5. Consider using more distinctive colors, sizes, or positioning if needed
6. Verify that all interactive elements are properly styled and functional

CRITICAL REQUIREMENTS:
- The changes must be immediately visible in the UI
- Elements should be properly positioned and styled
- Interactive elements should have clear visual feedback
- Overall layout should be clean and professional
- All requested features must be clearly implemented

Return complete updated HTML, CSS, and JavaScript files with your improvements applied.`;
  };

  // Helper function to combine HTML, CSS, and JS into a single HTML string
  const combineCodeIntoHTML = (htmlCode, cssCode, jsCode) => {
    // If htmlCode already contains <!DOCTYPE html>, use it as is
    if (htmlCode.includes("<!DOCTYPE html>")) {
      const htmlWithCSS = htmlCode.replace(
        "</head>",
        `<style>${cssCode}</style></head>`
      );
      const htmlWithScript = htmlWithCSS.replace(
        "</body>",
        `<script>${jsCode}</script></body>`
      );
      return htmlWithScript;
    } else {
      // If it's just HTML content without DOCTYPE, wrap it properly
      return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Live Preview</title>
    <style>${cssCode}</style>
</head>
<body>
    ${htmlCode}
    <script>${jsCode}</script>
</body>
</html>`;
    }
  };

  // Automated verification function
  const verifyUIChanges = async (prompt, generatedCode = null) => {
    try {
      setVerificationStatus("Taking Screenshot...");
      showToastNotification("Taking Screenshot...", "info");

      // Create an enhanced verification prompt
      const enhancedPrompt = createEnhancedVerificationPrompt(prompt);

      // Use generated code if provided, otherwise use current preview content
      let htmlContentToVerify;
      if (generatedCode) {
        // Combine the newly generated code into a single HTML string
        htmlContentToVerify = combineCodeIntoHTML(
          generatedCode.html || htmlCode,
          generatedCode.css || cssCode,
          generatedCode.javascript || jsCode
        );
        console.log("🔍 Verifying with generated code:", {
          hasHtml: !!generatedCode.html,
          hasCss: !!generatedCode.css,
          hasJs: !!generatedCode.javascript,
          htmlLength: htmlContentToVerify.length,
        });
      } else {
        // Fallback to current preview content
        htmlContentToVerify = previewContent;
        console.log("🔍 Verifying with current preview content");
      }

      const response = await fetch("http://localhost:3001/api/ai/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          htmlContent: htmlContentToVerify,
          prompt: enhancedPrompt,
        }),
      });

      const result = await response.json();

      if (result.success) {
        // Store enhanced verification result with test plan and step results
        const enhancedVerificationResult = {
          ...result.verification,
          testPlan: result.testPlan,
          results: result.results,
          screenshots: result.screenshots,
          consoleLogs: result.consoleLogs,
          verificationSummary: result.verificationSummary,
        };

        setVerificationResult(enhancedVerificationResult);
        setVerificationStatus("Verification Complete");

        // Check if this is a parsing failure vs actual verification failure
        const isParsingFailure =
          result.verification.verification ===
            "Failed to parse verification response" ||
          result.verification.verification ===
            "AI could not analyze the screenshot properly" ||
          result.verification.verification ===
            "AI cannot access or analyze the screenshot" ||
          result.verification.screenshotAccessError === true;

        if (result.verification.success) {
          showToastNotification(
            "✅ UI Changes Verified Successfully!",
            "success"
          );
          return { success: true, confidence: result.verification.confidence };
        } else if (isParsingFailure) {
          // This is a parsing/system failure, not a UI verification failure
          let errorMessage = "⚠️ Verification system error - please try again";
          let shouldStopRetries = false;

          if (
            result.verification.verification ===
              "AI cannot access or analyze the screenshot" ||
            result.verification.screenshotAccessError === true
          ) {
            errorMessage =
              "❌ Screenshot analysis not available - stopping automated process";
            shouldStopRetries = true;
          } else if (
            result.verification.verification ===
            "AI could not analyze the screenshot properly"
          ) {
            errorMessage = "⚠️ Screenshot analysis failed - please retry";
          }

          showToastNotification(errorMessage, "error");
          return {
            success: false,
            confidence: 0,
            isParsingFailure: true,
            shouldStopRetries: shouldStopRetries,
            issues: result.verification.issues,
            suggestions: result.verification.suggestions,
          };
        } else {
          // This is an actual verification failure (UI doesn't match request)
          showToastNotification(
            "❌ Verification Failed - Retrying...",
            "error"
          );
          return {
            success: false,
            confidence: result.verification.confidence,
            issues: result.verification.issues,
            suggestions: result.verification.suggestions,
          };
        }
      } else {
        // Handle server-side errors (like screenshot capture failure)
        let errorMessage = "❌ Verification Error";
        if (result.error === "Failed to capture screenshot for verification") {
          errorMessage = "❌ Screenshot capture failed - please retry";
        } else if (
          result.error === "Screenshot file was not created successfully"
        ) {
          errorMessage = "❌ Screenshot file creation failed - please retry";
        }

        showToastNotification(errorMessage, "error");
        return { success: false, confidence: 0, isParsingFailure: true };
      }
    } catch (error) {
      console.error("Verification error:", error);
      showToastNotification("❌ Verification Failed", "error");
      return { success: false, confidence: 0 };
    }
  };

  // Automated feedback loop
  const startAutomatedVerification = async () => {
    if (!aiPrompt.trim()) {
      showToastNotification(
        "Please enter a prompt for automated verification",
        "error"
      );
      return;
    }

    setIsAutoVerification(true);
    setRetryCount(0);
    setVerificationStatus("");
    setVerificationResult(null);

    // Store the original prompt for retry scenarios
    const originalPrompt = aiPrompt;

    let currentRetry = 0;
    let success = false;

    while (currentRetry < maxRetries && !success) {
      currentRetry++;
      setRetryCount(currentRetry);

      // Step 1: Generate Code
      showToastNotification("🔄 Generating Code...", "info");
      setVerificationStatus("Generating Code...");

      try {
        // Create enhanced prompt for automated generation
        const enhancedAutoPrompt = createEnhancedGenerationPrompt(aiPrompt);

        const generateResponse = await fetch(
          "http://localhost:3001/api/ai/generate",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              htmlCode,
              cssCode,
              jsCode,
              prompt: enhancedAutoPrompt,
              analysis: aiAnalysis,
            }),
          }
        );

        const generateResult = await generateResponse.json();

        if (!generateResult.success) {
          showToastNotification("❌ Code Generation Failed", "error");
          break;
        }

        // Step 2: Apply Changes
        showToastNotification("⚡ Applying Changes...", "info");
        setVerificationStatus("Applying Changes...");

        const generatedCode = generateResult.generatedCode;

        // Apply the generated code
        if (generatedCode.html) {
          setHtmlCode(generatedCode.html);
        }
        if (generatedCode.css) {
          setCssCode(generatedCode.css);
        }
        if (generatedCode.javascript) {
          setJsCode(generatedCode.javascript);
        }

        // Wait for the preview to update and state to be applied
        await new Promise((resolve) => setTimeout(resolve, 2000));

        // Step 3: Verify Changes
        showToastNotification("🔍 Verifying Result...", "info");
        setVerificationStatus("Verifying Result...");

        // Use the generated code directly for verification to ensure we're testing the latest changes
        const verificationResult = await verifyUIChanges(
          aiPrompt,
          generatedCode
        );

        if (verificationResult.success) {
          success = true;
          showToastNotification(
            "✅ UI Changes Verified Successfully!",
            "success"
          );
          setVerificationStatus("Success! Changes verified.");
          break;
        } else if (verificationResult.isParsingFailure) {
          // Parsing failure - check if we should stop retries
          if (verificationResult.shouldStopRetries) {
            showToastNotification(
              "❌ Screenshot analysis not available - stopping automated process",
              "error"
            );
            setVerificationStatus(
              "Screenshot analysis failed - manual verification needed"
            );
            break;
          } else {
            showToastNotification(
              "⚠️ Verification system error - stopping automated process",
              "error"
            );
            setVerificationStatus(
              "Verification system error - manual verification needed"
            );
            break;
          }
        } else {
          // If verification failed, prepare for next iteration
          if (currentRetry < maxRetries) {
            showToastNotification(
              `🔄 Retry ${currentRetry}/${maxRetries} - Adjusting code...`,
              "info"
            );
            setVerificationStatus(
              `Retry ${currentRetry}/${maxRetries} - Adjusting code...`
            );

            // Create a more detailed feedback prompt for the next iteration
            const feedbackPrompt = createRetryPrompt(
              originalPrompt,
              verificationResult,
              currentRetry,
              maxRetries
            );

            // Update the prompt for the next iteration
            setAiPrompt(feedbackPrompt);

            // Wait before next iteration
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }
      } catch (error) {
        console.error("Automated verification error:", error);
        showToastNotification("❌ Automated Verification Error", "error");
        break;
      }
    }

    if (!success) {
      showToastNotification(`❌ Failed after ${maxRetries} attempts`, "error");
      setVerificationStatus(`Failed after ${maxRetries} attempts`);
    }

    setIsAutoVerification(false);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>🚀 Live Code Editor</h1>
        <p>Professional Monaco Editor with Live Preview & AI Assistant</p>
        <button
          className="ai-toggle-btn"
          onClick={() => setShowAiPanel(!showAiPanel)}
        >
          {showAiPanel ? "🤖 Hide AI" : "🤖 Show AI"}
        </button>
      </header>

      <div className="main-container">
        {showAiPanel && (
          <div className="ai-panel">
            {/* <div className="ai-header">
              <h3>🤖 AI Assistant</h3>
              <p>Describe what you want to change or improve</p>
            </div> */}

            <div className="ai-input-section">
              <textarea
                className="ai-prompt-input"
                placeholder="e.g., 'Make the button more modern with better hover effects' or 'Fix the spacing between elements' or 'Add a dark mode toggle'"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                rows={3}
              />

              {/* Retry Indicator */}
              {retryCount > 0 && (
                <div className="retry-indicator">
                  <span className="retry-badge">
                    🔄 Retry Attempt {retryCount}/{maxRetries}
                  </span>
                  <span className="retry-info">
                    Previous attempt failed - adjusting approach...
                  </span>
                </div>
              )}

              <div className="ai-buttons">
                <button
                  className="ai-analyze-btn"
                  onClick={analyzeWithAI}
                  disabled={isAiProcessing || !aiPrompt.trim()}
                >
                  {isAiProcessing ? "🔍 Analyzing..." : "🔍 Analyze"}
                </button>
                <button
                  className="ai-generate-btn"
                  onClick={generateCodeWithAI}
                  disabled={isAiProcessing || !aiPrompt.trim()}
                >
                  {isAiProcessing ? "⚡ Generating..." : "⚡ Generate Code"}
                </button>
                <button
                  className="ai-manual-verify-btn"
                  onClick={startAutomatedVerification}
                  disabled={
                    isAutoVerification || isAiProcessing || !aiPrompt.trim()
                  }
                >
                  {isAutoVerification
                    ? "�� Auto-Verifying..."
                    : "🔄 Auto-Verify"}
                </button>
              </div>
            </div>

            {/* Automated Verification Status */}
            {isAutoVerification && (
              <div className="auto-verification-status">
                <div className="status-header">
                  <h4>🔄 Automated Verification</h4>
                  <div className="retry-counter">
                    Attempt {retryCount}/{maxRetries}
                  </div>
                </div>
                <div className="status-message">{verificationStatus}</div>
                {verificationResult && (
                  <div className="verification-details">
                    <div className="confidence">
                      Confidence: {verificationResult.confidence}%
                    </div>
                    <div className="verification-text">
                      {verificationResult.verification}
                    </div>

                    {/* Test Plan Display */}
                    {verificationResult.testPlan && (
                      <div className="test-plan">
                        <strong>📋 Test Plan:</strong>
                        <ul>
                          {verificationResult.testPlan.steps?.map(
                            (step, index) => (
                              <li key={index}>
                                {index + 1}. {step.action} on "{step.selector}"
                                → expect "{step.expected}"
                              </li>
                            )
                          )}
                        </ul>
                      </div>
                    )}

                    {/* Step Results Display */}
                    {verificationResult.results &&
                      verificationResult.results.length > 0 && (
                        <div className="step-results">
                          <strong>🔧 Execution Results:</strong>
                          <ul>
                            {verificationResult.results.map((result, index) => (
                              <li
                                key={index}
                                className={
                                  result.success ? "success" : "failed"
                                }
                              >
                                {result.success ? "✅" : "❌"} Step {index + 1}:{" "}
                                {result.step.action} on {result.step.selector}
                                {!result.success && result.error && (
                                  <div className="error-msg">
                                    → {result.error}
                                  </div>
                                )}
                                {result.evidence &&
                                  Object.keys(result.evidence).length > 0 && (
                                    <div className="evidence">
                                      Evidence:{" "}
                                      {JSON.stringify(result.evidence, null, 2)}
                                    </div>
                                  )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                    {verificationResult.issues &&
                      verificationResult.issues.length > 0 && (
                        <div className="issues">
                          <strong>Issues:</strong>
                          <ul>
                            {verificationResult.issues.map((issue, index) => (
                              <li key={index}>{issue}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    {verificationResult.suggestions &&
                      verificationResult.suggestions.length > 0 && (
                        <div className="suggestions">
                          <strong>Suggestions:</strong>
                          <ul>
                            {verificationResult.suggestions.map(
                              (suggestion, index) => (
                                <li key={index}>{suggestion}</li>
                              )
                            )}
                          </ul>
                        </div>
                      )}
                  </div>
                )}
              </div>
            )}

            {aiAnalysis && (
              <div className="ai-analysis">
                <h4>📊 AI Analysis:</h4>
                <div className="analysis-content">{aiAnalysis}</div>
              </div>
            )}

            {aiGeneratedCode && (
              <div className="ai-generated">
                <h4>�� Generated Code:</h4>
                <div className="generated-explanation">
                  {aiGeneratedCode.explanation}
                </div>
                <button className="apply-code-btn" onClick={applyGeneratedCode}>
                  ✅ Apply Changes
                </button>
                {aiGeneratedCode.rawResponse && (
                  <details className="raw-response">
                    <summary>View Raw AI Response</summary>
                    <pre>{aiGeneratedCode.rawResponse}</pre>
                  </details>
                )}
              </div>
            )}
          </div>
        )}

        <div className="content-area">
          <div className="editor-section">
            <div className="tab-container">
              <button
                className={`tab ${activeTab === "html" ? "active" : ""}`}
                onClick={() => setActiveTab("html")}
              >
                HTML
              </button>
              <button
                className={`tab ${activeTab === "css" ? "active" : ""}`}
                onClick={() => setActiveTab("css")}
              >
                CSS
              </button>
              <button
                className={`tab ${activeTab === "javascript" ? "active" : ""}`}
                onClick={() => setActiveTab("javascript")}
              >
                JavaScript
              </button>
            </div>

            <div className="editor-container">
              <Editor
                height="100%"
                language={getLanguage()}
                value={getValue()}
                onChange={(value) => handleEditorChange(value, getLanguage())}
                theme="vs-dark"
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  lineNumbers: "on",
                  roundedSelection: false,
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  wordWrap: "on",
                  folding: true,
                  lineDecorationsWidth: 10,
                  lineNumbersMinChars: 3,
                  glyphMargin: true,
                  renderLineHighlight: "all",
                  selectOnLineNumbers: true,
                  cursorBlinking: "smooth",
                  cursorSmoothCaretAnimation: "on",
                  smoothScrolling: true,
                  mouseWheelZoom: true,
                  bracketPairColorization: { enabled: true },
                  guides: {
                    bracketPairs: true,
                    indentation: true,
                  },
                }}
              />
            </div>
          </div>

          <div className="preview-section">
            <div className="preview-header">
              <h3>Live Preview</h3>
              <div className="preview-controls">
                <button
                  className="screenshot-btn"
                  onClick={captureScreenshot}
                  disabled={isCapturing}
                >
                  {isCapturing ? "📸 Capturing..." : "📸 Screenshot"}
                </button>
                <button
                  className="refresh-btn"
                  onClick={() => window.location.reload()}
                >
                  🔄 Refresh
                </button>
              </div>
            </div>
            {screenshotStatus && (
              <div className="screenshot-status">{screenshotStatus}</div>
            )}
            <div className="preview-container">
              <iframe
                title="Live Preview"
                srcDoc={previewContent}
                className="preview-iframe"
                sandbox="allow-scripts allow-same-origin"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Toast Notifications */}
      {showToast && (
        <div className={`toast-notification ${toastType}`}>
          <div className="toast-content">
            <span className="toast-message">{toastMessage}</span>
            <button className="toast-close" onClick={hideToast}>
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
