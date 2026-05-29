# Repository Visualizer

A Next.js application for analyzing GitHub repositories with AI-powered insights.

## Features

- Visualize repository structure as interactive graphs
- Analyze code quality and architecture with AI
- Support for multiple analysis depths (overview, structure, deep)
- Configurable AI models via OpenRouter
- GitHub API integration with optional token for higher rate limits

![alt text](image-1.png)

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- pnpm or npm
- GitHub account (for accessing repositories)
- OpenRouter API key (for AI analysis)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd repoVisualiser
```

2. Install dependencies:
```bash
pnpm install
# or
npm install
```

3. Set up environment variables:
   - Copy `.env.example` to `.env`
   - Fill in your OpenRouter API key and optional GitHub token:
   ```env
   OPENROUTER_API_KEY=your_openrouter_api_key_here
   OPENROUTER_MODEL_ID=mistralai/mistral-small-3.2-24b-instruct
   GITHUB_TOKEN=your_github_token_here  # optional
   ```

   > **Note**: You can specify any model available on OpenRouter by changing `OPENROUTER_MODEL_ID`.

4. Start the development server:
```bash
pnpm dev
# or
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## 🔧 Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `OPENROUTER_API_KEY` | API key for OpenRouter AI service | Yes |
| `OPENROUTER_MODEL_ID` | Model ID to use for AI analysis (default: `mistralai/mistral-small-3.2-24b-instruct`) | No |
| `GITHUB_TOKEN` | GitHub personal access token for accessing private repositories and avoiding rate limits | No |

### Available Models

You can use any model available on [OpenRouter](https://openrouter.ai/models). Popular choices:
- `anthropic/claude-3.5-sonnet`
- `openai/gpt-4o`
- `google/gemini-pro-1.5`
- `nvidia/nemotron-3-super-120b-a12b:free`

## 📁 Project Structure

```
repoVisualiser/
├── app/                  # Next.js app directory
│   ├── api/              # API routes
│   │   ├── analyze/      # Repository analysis endpoint
│   │   ├── ai-analyze/   # AI-powered analysis endpoint
│   │   └── ...           # Other analysis endpoints
│   ├── layout.tsx        # Root layout
│   └── page.tsx          # Home page
├── lib/                  # Utility functions
│   ├── github.ts         # GitHub API client
│   ├── build-graph.ts    # Repository graph builder
│   └── categorize.ts     # File categorization
├── components/           # React components
├── public/               # Static assets
└── styles/               # CSS styles
```

## 🛠️ How It Works

1. **Repository Analysis**: The `/api/analyze` endpoint fetches repository metadata and structure from GitHub, then builds a dependency graph.
2. **AI Analysis**: The `/api/ai-analyze` endpoint sends repository structure and key file contents to an AI model via OpenRouter to generate insights.
3. **Visualization**: The frontend displays the repository graph and AI-generated reports in an interactive UI.

### Repository Analysis with Category Filtering

For large repositories, you can filter the displayed nodes by category to avoid overwhelming the graph:
- Add a `category` parameter to your POST request to `/api/analyze`
- Only nodes matching the specified category (and their parent directories) will be included in the graph
- Available categories: `component`, `page`, `api`, `config`, `styles`, `docs`, `test`, `asset`, `other`, `folder`

#### Usage Example
```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://github.com/owner/repository",
    "category": "component"
  }'
```

#### JavaScript/Fetch Example
```javascript
fetch('/api/analyze', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://github.com/owner/repository',
    category: 'component'
  })
})
.then(response => response.json())
.then(data => console.log(data));
```

## 🤖 AI Analysis Features

The AI analysis provides:
- Project overview and purpose
- Technology stack detection
- Architecture analysis
- Key APIs and entry points identification
- Main functionality listing
- Code quality observations and suggestions

### File-Level Analysis
In addition to repository-wide analysis, you can get detailed analysis of specific files:
- Send a POST request to `/api/ai-analyze-file` with repository URL, branch, and file path
- Receive a comprehensive code review of the selected file
- Analysis includes file overview, code structure, implementation details, best practices, and summary
- Increased content limit (30KB) for substantial file analysis

#### Usage Example
```bash
curl -X POST http://localhost:3000/api/ai-analyze-file \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://github.com/owner/repository",
    "branch": "main",
    "filePath": "src/components/example.js"
  }'
```

#### JavaScript/Fetch Example
```javascript
fetch('/api/ai-analyze-file', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://github.com/owner/repository',
    branch: 'main',
    filePath: 'src/components/example.js'
  })
})
.then(response => response.text())
.then(analysis => console.log(analysis));
```

## 🔐 Security Notes

- Never commit your `.env.local` file to version control
- GitHub tokens should have minimal required permissions (public repo access is sufficient)
- OpenRouter API keys should be kept secure and not exposed in client-side code
