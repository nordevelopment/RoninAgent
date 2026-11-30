# RoninAgent

RoninAgent is an open-source, self-hosted AI agent for working with files, documents, and the web. You can chat with it in a browser, give it a folder to work in, and let it use tools to complete multi-step tasks. It also supports Telegram conversations and scheduled background tasks.

The app runs on Node.js with a Vue interface and stores chats, tasks, and memories in a local SQLite database. AI requests, embeddings, web requests, and optional image generation use the external services you configure.

[Project page and documentation](https://nordevelopment.github.io/RoninAgent)

## What the agent can do

- **Work with files:** list directories; read, create, update, move, and delete files within the current chat's folder. It can inspect text, code, CSV, JSON, PDF, Word, and Excel files.
- **Create documents:** write Word documents, Excel workbooks, and PDF reports. It can edit cells, add rows, and add sheets in an existing `.xlsx` file.
- **Research websites:** retrieve pages through a regular HTTP request or a headless browser for JavaScript-rendered sites. Included skills provide guidance for web research and marketplaces such as Amazon, Wildberries, Ozon, Temu, and List.am.
- **Work with images:** analyze uploaded images with a compatible vision model and generate images through Together AI or xAI when configured.
- **Remember useful context:** save and search facts across chats or within a single session. Memory is stored in SQLite, with vector search when embeddings are available and a text-search fallback.
- **Run recurring work:** create scheduled tasks in the web interface, with optional Telegram notifications. Telegram can also be used as a chat interface.
- **Use specialized agents:** create profiles with their own Markdown instructions and skills, then select an agent for a conversation.

The web interface includes streamed responses, tool progress, file and image uploads, chat history, agent management, tasks, settings, and light and dark themes. Runs and their tool results are recorded so you can inspect what happened.

## Chat folders

Each chat works in one folder. If you start a chat without choosing a folder, RoninAgent creates a dedicated folder under `workspace/` when you send the first message or upload a file. The **+** menu beside the chat input lets you choose an existing folder instead, including one outside `workspace/` that the server can access. On a local installation, the folder picker opens on the server machine; for a remote installation, you can enter an absolute path on that server.

The agent's file tools and uploads are limited to the selected chat folder. Deleting a chat also deletes its automatically created folder and contents. A folder you selected manually is kept when the chat is deleted. Scheduled tasks and Telegram chats have their own folders.

## Get started

You need Node.js 20 or later and npm. A chat-completions-compatible AI provider and API key are needed for agent responses; the example configuration uses OpenRouter.

```bash
git clone https://github.com/nordevelopment/RoninAgent.git
cd RoninAgent
npm install
```

You can configure the provider in the web **Settings** page, or copy `.env.example` to `.env` and set `AI_API_KEY`, `AI_API_URL`, and `AI_DEFAULT_MODEL`. Configure an embedding model if you want semantic memory search. Together AI, xAI, and Telegram credentials are optional.

```bash
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The first `npm start` builds the application if the build output is missing. By default, the server listens only on `127.0.0.1`.

For development:

```bash
npm run dev        # backend watcher and Vite frontend
npm run build      # production backend and frontend
npm run typecheck
npm run lint
npm test
```

## Configuration and access

- `AI_API_KEY`, `AI_API_URL`, `AI_DEFAULT_MODEL`: model connection used for chat and tool calls. Set `AI_CONTEXT_WINDOW` if automatic context-limit detection is unsuitable for your model.
- `AI_EMBEDDING_MODEL`, `AI_EMBEDDING_DIM`: optional semantic memory configuration. If you change the embedding dimension, run `npm run memory:reindex`.
- `IMAGE_DEFAULT_PROVIDER`, `TOGETHER_API_KEY`, `XAI_API_KEY`: optional image generation settings.
- `TELEGRAM_BOT_TOKEN`, `ALLOWED_TELEGRAM_USER_IDS`: optional Telegram bot and user allowlist. Set the allowlist before making a bot available to others.
- `HOST`, `PORT`, `APP_USER`, `APP_PASSWORD`: server binding and optional HTTP Basic authentication. Set a strong password when access is possible beyond your own machine.

For remote access, use a private network or a TLS reverse proxy. Do not expose an unprotected HTTP server directly to the internet. Selecting an external chat folder grants the agent access to that folder with the permissions of the server process; choose it deliberately. The folder boundary is enforced by application path checks, not by an operating system sandbox.

The web chat asks for approval before destructive or overwrite operations such as deleting and moving files, changing existing spreadsheets, and deleting memories. Unattended Telegram and scheduled runs deny operations that need approval. Existing files must be read before the agent overwrites them.

## Project structure

- `backend/`: Fastify API, agent loop, tools, integrations, and SQLite storage.
- `frontend/`: Vue chat interface and management pages.
- `agents/`: editable agent instructions and agent-specific skills.
- `skills/`: shared Markdown instructions for specialized tasks.
- `workspace/`: default location for automatically created chat folders.
- `tests/`: automated tests.

## License

The project declares the MIT license in `package.json`.
