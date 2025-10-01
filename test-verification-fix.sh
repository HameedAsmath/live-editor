#!/bin/bash

echo "🧪 Testing Screenshot Fix"
echo "=========================="
echo ""

# Clean old screenshots
echo "1️⃣ Cleaning old screenshots..."
rm -f screenshots/step-*.png
echo "   ✅ Removed old step screenshots"
echo ""

# Count screenshots before
BEFORE_COUNT=$(ls screenshots/*.png 2>/dev/null | wc -l)
echo "2️⃣ Screenshots before test: $BEFORE_COUNT"
echo ""

# Run verification test
echo "3️⃣ Running verification test..."
echo "   (Check server console for detailed logs)"
echo ""

curl -s -X POST http://localhost:3001/api/ai/verify \
  -H "Content-Type: application/json" \
  -d '{
    "htmlContent": "<!DOCTYPE html><html><body><button class=\"theme-btn\" onclick=\"document.body.classList.toggle('\''dark'\'')\">Toggle Theme</button></body></html>",
    "prompt": "verify the theme toggle button works"
  }' > /tmp/verify_result.json

# Count screenshots after
AFTER_COUNT=$(ls screenshots/*.png 2>/dev/null | wc -l)
STEP_SCREENSHOTS=$(ls screenshots/step-*.png 2>/dev/null | wc -l)
VERIFICATION_SCREENSHOTS=$(ls screenshots/verification-*.png 2>/dev/null | wc -l)

echo ""
echo "4️⃣ Results:"
echo "   Total screenshots after test: $AFTER_COUNT"
echo "   New screenshots created: $((AFTER_COUNT - BEFORE_COUNT))"
echo "   ├── verification-* files: $VERIFICATION_SCREENSHOTS"
echo "   └── step-* files: $STEP_SCREENSHOTS"
echo ""

# Check if fix worked
if [ $STEP_SCREENSHOTS -eq 0 ]; then
    echo "✅ SUCCESS! No step screenshots created"
    echo "   Only 2 screenshots: initial + final"
else
    echo "❌ FAILURE! Step screenshots still being created"
    echo "   Please restart the server: pkill -f 'node server.js' && node server.js"
fi
echo ""

# Show latest screenshots
echo "5️⃣ Latest screenshots:"
ls -lt screenshots/*.png 2>/dev/null | head -5
echo ""

echo "📋 Full verification response saved to: /tmp/verify_result.json"

