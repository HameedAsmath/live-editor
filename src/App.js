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
          prompt: aiPrompt,
          analysis: aiAnalysis,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setAiGeneratedCode(result.generatedCode);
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

    // Helper function to merge code changes
    const mergeCodeChanges = (currentCode, newCode, language) => {
      if (!newCode) return currentCode;

      // If the new code looks like a complete replacement (contains <!DOCTYPE> for HTML, or starts with body { for CSS)
      if (language === "html" && newCode.includes("<!DOCTYPE")) {
        return newCode;
      }
      if (language === "css" && newCode.trim().startsWith("body {")) {
        return newCode;
      }
      if (
        language === "javascript" &&
        newCode.includes("document.addEventListener")
      ) {
        return newCode;
      }

      // For CSS: insert new rules before the last closing brace or at the end
      if (language === "css") {
        const trimmedNewCode = newCode.trim();
        if (trimmedNewCode) {
          // If current code ends with a closing brace, insert before it
          if (currentCode.trim().endsWith("}")) {
            const lastBraceIndex = currentCode.lastIndexOf("}");
            return (
              currentCode.slice(0, lastBraceIndex) +
              "\n\n" +
              trimmedNewCode +
              "\n" +
              currentCode.slice(lastBraceIndex)
            );
          } else {
            // Otherwise append at the end
            return currentCode + "\n\n" + trimmedNewCode;
          }
        }
      }

      // For JavaScript: append at the end
      if (language === "javascript") {
        const trimmedNewCode = newCode.trim();
        if (trimmedNewCode) {
          return currentCode + "\n\n" + trimmedNewCode;
        }
      }

      // For HTML: append at the end (before closing body tag if it exists)
      if (language === "html") {
        const trimmedNewCode = newCode.trim();
        if (trimmedNewCode) {
          if (currentCode.includes("</body>")) {
            const bodyCloseIndex = currentCode.lastIndexOf("</body>");
            return (
              currentCode.slice(0, bodyCloseIndex) +
              "\n    " +
              trimmedNewCode +
              "\n" +
              currentCode.slice(bodyCloseIndex)
            );
          } else {
            return currentCode + "\n" + trimmedNewCode;
          }
        }
      }

      return currentCode;
    };

    if (aiGeneratedCode.html !== null) {
      setHtmlCode(mergeCodeChanges(htmlCode, aiGeneratedCode.html, "html"));
    }
    if (aiGeneratedCode.css !== null) {
      setCssCode(mergeCodeChanges(cssCode, aiGeneratedCode.css, "css"));
    }
    if (aiGeneratedCode.javascript !== null) {
      setJsCode(
        mergeCodeChanges(jsCode, aiGeneratedCode.javascript, "javascript")
      );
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
            <div className="ai-header">
              <h3>🤖 AI Assistant</h3>
              <p>Describe what you want to change or improve</p>
            </div>

            <div className="ai-input-section">
              <textarea
                className="ai-prompt-input"
                placeholder="e.g., 'Make the button more modern with better hover effects' or 'Fix the spacing between elements' or 'Add a dark mode toggle'"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                rows={3}
              />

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
              </div>
            </div>

            {aiAnalysis && (
              <div className="ai-analysis">
                <h4>📊 AI Analysis:</h4>
                <div className="analysis-content">{aiAnalysis}</div>
              </div>
            )}

            {aiGeneratedCode && (
              <div className="ai-generated">
                <h4>🎯 Generated Code:</h4>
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
    </div>
  );
}

export default App;
