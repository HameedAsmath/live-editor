# Live Code Editor

A professional live code editor with Monaco Editor, real-time preview, screenshot capture, and AI-powered code generation.

## Features

- **Monaco Editor Integration**: Professional code editing experience
- **Live Preview**: Real-time preview of HTML, CSS, and JavaScript
- **Screenshot Capture**: Automated screenshot capture using Playwright
- **AI-Powered Code Generation**: OpenAI integration for intelligent code suggestions
- **Modern UI**: Beautiful, responsive design with dark theme

## AI Integration Setup

To use the AI features, you need to set up your OpenAI API key:

1. Get your API key from [OpenAI Platform](https://platform.openai.com/api-keys)
2. Copy the `.env.example` file to `.env`:
   ```bash
   cp .env.example .env
   ```
3. Edit the `.env` file and replace `your_openai_api_key_here` with your actual API key:
   ```
   OPENAI_API_KEY=sk-your-actual-api-key-here
   ```

The application uses GPT-4o for intelligent code analysis and generation.

## Installation

```bash
npm install
```

## Usage

Start both the React app and the Express server:

```bash
npm run dev
```

This will start:

- React app on http://localhost:3000
- Express server on http://localhost:3001

## AI Features

### Code Analysis

- Analyze your current code with natural language prompts
- Get detailed feedback on UI/UX issues
- Identify potential improvements

### Code Generation

- Generate improved code based on your prompts
- Apply changes directly to your editor
- Iterative improvement workflow

### Example Prompts

- "Make the button more modern with better hover effects"
- "Fix the spacing between elements"
- "Add a dark mode toggle"
- "Improve the color scheme"
- "Make the layout more responsive"

## API Endpoints

- `POST /api/screenshot` - Capture screenshots
- `GET /api/screenshots` - List captured screenshots
- `POST /api/ai/analyze` - Analyze code with AI
- `POST /api/ai/generate` - Generate improved code
- `GET /api/health` - Health check

## Tech Stack

- **Frontend**: React, Monaco Editor
- **Backend**: Express.js, Playwright
- **AI**: OpenAI GPT-4
- **Styling**: CSS3 with modern gradients and animations

## Development

```bash
# Start React development server
npm start

# Start Express server
npm run server

# Start both servers
npm run dev
```

## Screenshots

Screenshots are automatically saved to the `screenshots/` directory with timestamps.

## License

MIT
