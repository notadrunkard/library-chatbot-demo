# Library Chatbot Demo (MVP)

An embeddable, zero-conflict **Shadow DOM sidebar chatbot** for a college library, powered by **Google AI Studio (Gemini)** and **Vercel Serverless Functions**.

Drop a single `<script>` tag into any website—plain HTML, React, Next.js, Vue, Angular, WordPress, PHP, Django, etc.—and a bottom-left side button appears without touching or conflicting with the host site's CSS or JavaScript.

## Features
- **Stack-agnostic plugin:** Self-contained vanilla JS Web Component with Shadow DOM style isolation.
- **Side button + overlay sidebar:** Slim tab docked at the bottom-left edge that slides open as an overlay sidebar (full-screen on mobile) without shifting host page layout.
- **Light / Dark mode:** Auto-detects system theme with a header toggle persisted in `localStorage`.
- **Easy FAQ editing:** Update `knowledge/faq.md` and push to update the bot's answers.
- **English + Latin-script Hinglish:** Strictly avoids non-Latin scripts.
- **Free-tier friendly:** Uses `gemini-3.5-flash-lite` primary with automatic fallback to `gemini-3.1-flash-lite` on rate limits or transient errors, stateless backend, per-IP rate limiting, and configurable CORS.
- **Database-ready scaffold:** `api/_lib/tools.ts` contains Gemini function-calling stubs for future catalogue/OPAC/DB integration.

## Project Structure
```text
├── api/
│   ├── chat.ts              # Serverless endpoint (CORS, rate limit, chat)
│   └── _lib/
│       ├── gemini.ts        # Gemini client, prompt rules, model fallback
│       ├── knowledge.ts     # Reads and caches knowledge/faq.md
│       ├── rateLimit.ts     # In-memory per-IP rate limiter
│       └── tools.ts         # Future database/catalogue tool adapter scaffold
├── knowledge/
│   └── faq.md               # Editable Markdown FAQ knowledge base
├── public/
│   ├── index.html           # Plain standalone demo page
│   └── widget.js            # Standalone embeddable Shadow DOM plugin
├── .env.example
├── package.json
├── tsconfig.json
└── vercel.json
```

## Deploy to Vercel (Manual Steps)
1. Get a free API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Go to [Vercel Dashboard](https://vercel.com/new) and import the `library-chatbot-demo` GitHub repository.
3. Keep **Framework Preset** as **Other** (Vercel reads `vercel.json` automatically).
4. Under **Environment Variables**, add:
   - `GEMINI_API_KEY` = your Google AI Studio key *(required)*
   - `PRIMARY_MODEL` = `gemini-3.5-flash-lite` *(optional; this is the default)*
   - `FALLBACK_MODEL` = `gemini-3.1-flash-lite` *(optional; this is the default)*
   - `ALLOWED_ORIGINS` = `*` for testing, or comma-separated host origins in production (e.g., `https://library.yourcollege.edu`)
5. Click **Deploy**.

Once live:
- Visit `https://<your-project>.vercel.app/` for the plain demo page with the bottom-left side button.
- Visit `https://<your-project>.vercel.app/api/chat` (`GET`) to verify the backend health check.

## Embed on Any Website
Add this single line right before `</body>` on any site:

```html
<script
  src="https://<your-project>.vercel.app/widget.js"
  data-position="left"
  defer
></script>
```

### Optional `data-*` Attributes
| Attribute | Default | Description |
|---|---|---|
| `data-position` | `left` | Dock side (`left` or `right`) |
| `data-theme` | `auto` | Initial theme (`light`, `dark`, or `auto`) |
| `data-color` | `#2563eb` | Accent hex colour for button, user bubbles, and focus ring |
| `data-title` | `Library Assistant` | Sidebar header title |
| `data-subtitle` | `College Library FAQ` | Sidebar header subtitle |
| `data-button-label` | `Library Help` | Text shown on the side trigger button |
| `data-greeting` | Built-in welcome text | First bot message in the chat |
| `data-starters` | 4 library FAQ chips | Pipe-separated starter questions (`A\|B\|C`) |
| `data-api-url` | Auto-detected from script origin | Override chat API endpoint URL |

### Optional JavaScript Controls
Once loaded, the host page can optionally control the sidebar via:
```js
window.LibraryChatWidget.open();
window.LibraryChatWidget.close();
window.LibraryChatWidget.toggle();
window.LibraryChatWidget.setTheme('dark'); // 'light' | 'dark'
```

## Updating FAQs
Edit `knowledge/faq.md` directly on GitHub or locally and push to `main`. Vercel redeploys automatically.

## Connecting a Database Later
Open `api/_lib/tools.ts`, implement `CatalogAdapter` for your database (Supabase/Postgres, MongoDB, or Koha OPAC), wire `libraryToolDeclarations` into `api/_lib/gemini.ts`, and set `DATABASE_URL` + `ENABLE_DB_TOOLS=true` in Vercel Environment Variables.
