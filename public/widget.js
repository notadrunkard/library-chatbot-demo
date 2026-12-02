(function () {
  'use strict';

  var TAG_NAME = 'library-chat-widget';
  var STORAGE_HISTORY_KEY = 'lib_chat_widget_history_v1';
  var STORAGE_THEME_KEY = 'lib_chat_widget_theme_v1';
  var MAX_STORED_MESSAGES = 20;
  var MAX_CONTEXT_MESSAGES = 10;

  var scriptEl =
    document.currentScript ||
    document.querySelector('script[src*="widget.js"]');

  function getDefaultApiUrl() {
    try {
      if (scriptEl && scriptEl.src) {
        return new URL('/api/chat', scriptEl.src).href;
      }
    } catch (_err) {
      // Fallback to same origin
    }
    return '/api/chat';
  }

  function readConfig() {
    var ds = (scriptEl && scriptEl.dataset) || {};
    var pos = (ds.position || 'left').toLowerCase() === 'right' ? 'right' : 'left';
    var themeAttr = (ds.theme || 'auto').toLowerCase();
    var theme =
      themeAttr === 'dark' || themeAttr === 'light' ? themeAttr : 'auto';
    var startersRaw =
      ds.starters ||
      'Library timings|Borrowing limits|Late fine rules|Wi-Fi & facilities';

    return {
      apiUrl: (ds.apiUrl || getDefaultApiUrl()).trim(),
      title: ds.title || 'Library Assistant',
      subtitle: ds.subtitle || 'College Library FAQ',
      greeting:
        ds.greeting ||
        'Hi! Ask me about library timings, borrowing rules, fines, or facilities (English or Hinglish).',
      color: ds.color || '#2563eb',
      position: pos,
      theme: theme,
      buttonLabel: ds.buttonLabel || 'Library Help',
      starters: startersRaw
        .split('|')
        .map(function (s) {
          return s.trim();
        })
        .filter(Boolean)
        .slice(0, 6),
    };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInlineMarkdown(escapedLine) {
    var text = escapedLine;
    // Inline code
    text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
    // Markdown links [label](https://...)
    text = text.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );
    // Bold
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // Italic
    text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return text;
  }

  function renderMarkdown(rawText) {
    var lines = escapeHtml(rawText).split(/\r?\n/);
    var html = [];
    var inList = false;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);

      if (bulletMatch) {
        if (!inList) {
          html.push('<ul>');
          inList = true;
        }
        html.push('<li>' + formatInlineMarkdown(bulletMatch[1]) + '</li>');
      } else {
        if (inList) {
          html.push('</ul>');
          inList = false;
        }
        if (line.trim() === '') {
          html.push('<div class="lcw-spacer"></div>');
        } else {
          html.push('<p>' + formatInlineMarkdown(line) + '</p>');
        }
      }
    }

    if (inList) {
      html.push('</ul>');
    }
    return html.join('');
  }

  var STYLES = [
    ':host {',
    '  all: initial;',
    '  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif;',
    '  font-size: 14px;',
    '  line-height: 1.45;',
    '  color: var(--lcw-text);',
    '  --lcw-accent: #2563eb;',
    '  --lcw-accent-contrast: #ffffff;',
    '  --lcw-bg: #ffffff;',
    '  --lcw-surface: #f8fafc;',
    '  --lcw-surface-hover: #eef2f7;',
    '  --lcw-border: #e2e8f0;',
    '  --lcw-text: #0f172a;',
    '  --lcw-muted: #64748b;',
    '  --lcw-bot-bg: #f1f5f9;',
    '  --lcw-bot-text: #0f172a;',
    '  --lcw-input-bg: #ffffff;',
    '  --lcw-shadow: 0 12px 36px rgba(15, 23, 42, 0.16);',
    '  --lcw-backdrop: rgba(15, 23, 42, 0.35);',
    '}',
    ':host([data-theme="dark"]) {',
    '  --lcw-bg: #0f172a;',
    '  --lcw-surface: #1e293b;',
    '  --lcw-surface-hover: #293548;',
    '  --lcw-border: #334155;',
    '  --lcw-text: #f1f5f9;',
    '  --lcw-muted: #94a3b8;',
    '  --lcw-bot-bg: #1e293b;',
    '  --lcw-bot-text: #f1f5f9;',
    '  --lcw-input-bg: #0b1220;',
    '  --lcw-shadow: 0 16px 44px rgba(0, 0, 0, 0.5);',
    '  --lcw-backdrop: rgba(2, 6, 23, 0.55);',
    '}',
    '*, *::before, *::after { box-sizing: border-box; }',

    /* Side trigger button (docked bottom-left by default, mirrored on right) */
    '.lcw-trigger {',
    '  position: fixed;',
    '  bottom: 24px;',
    '  left: 0;',
    '  z-index: 2147483645;',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 8px;',
    '  padding: 11px 16px 11px 14px;',
    '  border: 1px solid rgba(255, 255, 255, 0.16);',
    '  border-left: none;',
    '  border-radius: 0 999px 999px 0;',
    '  background: var(--lcw-accent);',
    '  color: var(--lcw-accent-contrast);',
    '  font-family: inherit;',
    '  font-size: 14px;',
    '  font-weight: 600;',
    '  cursor: pointer;',
    '  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.2);',
    '  transition: transform 0.22s ease, opacity 0.22s ease, padding 0.2s ease;',
    '}',
    '.lcw-trigger:hover { padding-left: 18px; }',
    '.lcw-trigger:focus-visible { outline: 2px solid var(--lcw-text); outline-offset: 2px; }',
    ':host([data-position="right"]) .lcw-trigger {',
    '  left: auto;',
    '  right: 0;',
    '  border-left: 1px solid rgba(255, 255, 255, 0.16);',
    '  border-right: none;',
    '  border-radius: 999px 0 0 999px;',
    '  padding: 11px 14px 11px 16px;',
    '}',
    ':host([data-position="right"]) .lcw-trigger:hover { padding-right: 18px; padding-left: 16px; }',
    ':host([data-open="true"]) .lcw-trigger {',
    '  opacity: 0;',
    '  pointer-events: none;',
    '  transform: translateX(-100%);',
    '}',
    ':host([data-position="right"][data-open="true"]) .lcw-trigger {',
    '  transform: translateX(100%);',
    '}',

    /* Backdrop */
    '.lcw-backdrop {',
    '  position: fixed;',
    '  inset: 0;',
    '  z-index: 2147483646;',
    '  background: var(--lcw-backdrop);',
    '  opacity: 0;',
    '  pointer-events: none;',
    '  transition: opacity 0.24s ease;',
    '}',
    ':host([data-open="true"]) .lcw-backdrop {',
    '  opacity: 1;',
    '  pointer-events: auto;',
    '}',

    /* Expandable Sidebar Overlay */
    '.lcw-sidebar {',
    '  position: fixed;',
    '  top: 0;',
    '  bottom: 0;',
    '  left: 0;',
    '  z-index: 2147483647;',
    '  width: min(390px, 100vw);',
    '  height: 100dvh;',
    '  display: flex;',
    '  flex-direction: column;',
    '  background: var(--lcw-bg);',
    '  color: var(--lcw-text);',
    '  border-right: 1px solid var(--lcw-border);',
    '  box-shadow: var(--lcw-shadow);',
    '  transform: translateX(-104%);',
    '  transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);',
    '}',
    ':host([data-position="right"]) .lcw-sidebar {',
    '  left: auto;',
    '  right: 0;',
    '  border-right: none;',
    '  border-left: 1px solid var(--lcw-border);',
    '  transform: translateX(104%);',
    '}',
    ':host([data-open="true"]) .lcw-sidebar {',
    '  transform: translateX(0);',
    '}',

    /* Header */
    '.lcw-header {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: 10px;',
    '  padding: 14px 14px 14px 16px;',
    '  background: var(--lcw-surface);',
    '  border-bottom: 1px solid var(--lcw-border);',
    '  flex-shrink: 0;',
    '}',
    '.lcw-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }',
    '.lcw-avatar {',
    '  width: 34px;',
    '  height: 34px;',
    '  border-radius: 10px;',
    '  background: var(--lcw-accent);',
    '  color: var(--lcw-accent-contrast);',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  flex-shrink: 0;',
    '}',
    '.lcw-titles { min-width: 0; }',
    '.lcw-title {',
    '  margin: 0;',
    '  font-size: 15px;',
    '  font-weight: 700;',
    '  color: var(--lcw-text);',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '}',
    '.lcw-subtitle {',
    '  margin: 1px 0 0;',
    '  font-size: 12px;',
    '  color: var(--lcw-muted);',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '}',
    '.lcw-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }',
    '.lcw-icon-btn {',
    '  width: 32px;',
    '  height: 32px;',
    '  border: none;',
    '  border-radius: 8px;',
    '  background: transparent;',
    '  color: var(--lcw-muted);',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  cursor: pointer;',
    '  transition: background 0.15s ease, color 0.15s ease;',
    '}',
    '.lcw-icon-btn:hover { background: var(--lcw-surface-hover); color: var(--lcw-text); }',

    /* Messages area */
    '.lcw-messages {',
    '  flex: 1;',
    '  overflow-y: auto;',
    '  padding: 16px;',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 12px;',
    '  scroll-behavior: smooth;',
    '}',
    '.lcw-row { display: flex; flex-direction: column; max-width: 88%; }',
    '.lcw-row.user { align-self: flex-end; align-items: flex-end; }',
    '.lcw-row.bot { align-self: flex-start; align-items: flex-start; }',
    '.lcw-bubble {',
    '  padding: 10px 13px;',
    '  border-radius: 14px;',
    '  font-size: 14px;',
    '  line-height: 1.5;',
    '  word-wrap: break-word;',
    '  overflow-wrap: anywhere;',
    '}',
    '.lcw-row.user .lcw-bubble {',
    '  background: var(--lcw-accent);',
    '  color: var(--lcw-accent-contrast);',
    '  border-bottom-right-radius: 4px;',
    '}',
    '.lcw-row.bot .lcw-bubble {',
    '  background: var(--lcw-bot-bg);',
    '  color: var(--lcw-bot-text);',
    '  border-bottom-left-radius: 4px;',
    '}',
    '.lcw-row.error .lcw-bubble {',
    '  background: rgba(239, 68, 68, 0.12);',
    '  color: #dc2626;',
    '  border: 1px solid rgba(239, 68, 68, 0.25);',
    '}',
    ':host([data-theme="dark"]) .lcw-row.error .lcw-bubble { color: #fca5a5; }',
    '.lcw-bubble p { margin: 0 0 6px; }',
    '.lcw-bubble p:last-child { margin-bottom: 0; }',
    '.lcw-bubble ul { margin: 4px 0 6px; padding-left: 18px; }',
    '.lcw-bubble ul:last-child { margin-bottom: 0; }',
    '.lcw-bubble li { margin: 2px 0; }',
    '.lcw-bubble code {',
    '  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;',
    '  font-size: 12.5px;',
    '  padding: 1px 4px;',
    '  border-radius: 4px;',
    '  background: rgba(127, 127, 127, 0.16);',
    '}',
    '.lcw-bubble a { color: inherit; text-decoration: underline; }',
    '.lcw-spacer { height: 6px; }',

    /* Starter chips */
    '.lcw-starters {',
    '  display: flex;',
    '  flex-wrap: wrap;',
    '  gap: 6px;',
    '  margin-top: 2px;',
    '}',
    '.lcw-chip {',
    '  border: 1px solid var(--lcw-border);',
    '  background: var(--lcw-surface);',
    '  color: var(--lcw-text);',
    '  font-family: inherit;',
    '  font-size: 12.5px;',
    '  padding: 6px 11px;',
    '  border-radius: 999px;',
    '  cursor: pointer;',
    '  transition: background 0.15s ease, border-color 0.15s ease;',
    '}',
    '.lcw-chip:hover {',
    '  background: var(--lcw-surface-hover);',
    '  border-color: var(--lcw-accent);',
    '}',

    /* Typing indicator */
    '.lcw-typing {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 4px;',
    '  padding: 4px 2px;',
    '}',
    '.lcw-dot {',
    '  width: 6px;',
    '  height: 6px;',
    '  border-radius: 50%;',
    '  background: var(--lcw-muted);',
    '  animation: lcw-bounce 1.2s infinite ease-in-out;',
    '}',
    '.lcw-dot:nth-child(2) { animation-delay: 0.18s; }',
    '.lcw-dot:nth-child(3) { animation-delay: 0.36s; }',
    '@keyframes lcw-bounce {',
    '  0%, 80%, 100% { opacity: 0.3; transform: translateY(0); }',
    '  40% { opacity: 1; transform: translateY(-3px); }',
    '}',

    /* Composer */
    '.lcw-form {',
    '  display: flex;',
    '  align-items: flex-end;',
    '  gap: 8px;',
    '  padding: 12px 14px;',
    '  background: var(--lcw-surface);',
    '  border-top: 1px solid var(--lcw-border);',
    '  flex-shrink: 0;',
    '}',
    '.lcw-input {',
    '  flex: 1;',
    '  resize: none;',
    '  min-height: 40px;',
    '  max-height: 110px;',
    '  padding: 9px 12px;',
    '  border: 1px solid var(--lcw-border);',
    '  border-radius: 12px;',
    '  background: var(--lcw-input-bg);',
    '  color: var(--lcw-text);',
    '  font-family: inherit;',
    '  font-size: 14px;',
    '  line-height: 1.4;',
    '  outline: none;',
    '}',
    '.lcw-input:focus { border-color: var(--lcw-accent); }',
    '.lcw-input::placeholder { color: var(--lcw-muted); }',
    '.lcw-send {',
    '  width: 40px;',
    '  height: 40px;',
    '  border: none;',
    '  border-radius: 12px;',
    '  background: var(--lcw-accent);',
    '  color: var(--lcw-accent-contrast);',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  cursor: pointer;',
    '  flex-shrink: 0;',
    '  transition: opacity 0.15s ease;',
    '}',
    '.lcw-send:disabled { opacity: 0.45; cursor: not-allowed; }',
    '.lcw-footer-note {',
    '  font-size: 11px;',
    '  text-align: center;',
    '  color: var(--lcw-muted);',
    '  padding: 0 14px 10px;',
    '  background: var(--lcw-surface);',
    '  flex-shrink: 0;',
    '}',
  ].join('\n');

  var ICONS = {
    book: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    sun: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
    moon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    trash: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    send: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',
  };

  function resolveInitialTheme(configTheme) {
    try {
      var saved = window.localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (_err) {
      // Ignore storage errors
    }
    if (configTheme === 'light' || configTheme === 'dark') {
      return configTheme;
    }
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
    return 'light';
  }

  function loadHistory() {
    try {
      var raw = window.sessionStorage.getItem(STORAGE_HISTORY_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(function (m) {
          return (
            m &&
            (m.role === 'user' || m.role === 'model') &&
            typeof m.text === 'string' &&
            m.text.trim().length > 0
          );
        })
        .slice(-MAX_STORED_MESSAGES);
    } catch (_err) {
      return [];
    }
  }

  function saveHistory(messages) {
    try {
      window.sessionStorage.setItem(
        STORAGE_HISTORY_KEY,
        JSON.stringify(messages.slice(-MAX_STORED_MESSAGES))
      );
    } catch (_err) {
      // Ignore storage errors
    }
  }

  class LibraryChatWidgetElement extends HTMLElement {
    constructor() {
      super();
      this._config = readConfig();
      this._messages = loadHistory();
      this._isOpen = false;
      this._isLoading = false;
      this._theme = resolveInitialTheme(this._config.theme);
      this._shadow = this.attachShadow({ mode: 'open' });
      this._onKeyDown = this._handleGlobalKeyDown.bind(this);
    }

    connectedCallback() {
      this.setAttribute('data-position', this._config.position);
      this.setAttribute('data-theme', this._theme);
      this.setAttribute('data-open', 'false');
      this.style.setProperty('--lcw-accent', this._config.color);
      this._renderShell();
      this._renderMessages();
      document.addEventListener('keydown', this._onKeyDown);
    }

    disconnectedCallback() {
      document.removeEventListener('keydown', this._onKeyDown);
    }

    open() {
      if (this._isOpen) return;
      this._isOpen = true;
      this.setAttribute('data-open', 'true');
      this._triggerBtn.setAttribute('aria-expanded', 'true');
      var input = this._inputEl;
      setTimeout(function () {
        if (input) input.focus();
      }, 220);
    }

    close() {
      if (!this._isOpen) return;
      this._isOpen = false;
      this.setAttribute('data-open', 'false');
      this._triggerBtn.setAttribute('aria-expanded', 'false');
    }

    toggle() {
      if (this._isOpen) {
        this.close();
      } else {
        this.open();
      }
    }

    setTheme(theme) {
      var next = theme === 'dark' ? 'dark' : 'light';
      this._theme = next;
      this.setAttribute('data-theme', next);
      try {
        window.localStorage.setItem(STORAGE_THEME_KEY, next);
      } catch (_err) {
        // Ignore storage errors
      }
      if (this._themeBtn) {
        this._themeBtn.innerHTML = next === 'dark' ? ICONS.sun : ICONS.moon;
        this._themeBtn.setAttribute(
          'aria-label',
          next === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
        );
      }
    }

    _handleGlobalKeyDown(event) {
      if (event.key === 'Escape' && this._isOpen) {
        this.close();
      }
    }

    _renderShell() {
      var cfg = this._config;
      var root = this._shadow;

      root.innerHTML =
        '<style>' +
        STYLES +
        '</style>' +
        '<button type="button" class="lcw-trigger" aria-expanded="false" aria-label="Open ' +
        escapeHtml(cfg.title) +
        '">' +
        ICONS.book +
        '<span>' +
        escapeHtml(cfg.buttonLabel) +
        '</span>' +
        '</button>' +
        '<div class="lcw-backdrop" part="backdrop"></div>' +
        '<aside class="lcw-sidebar" role="dialog" aria-modal="false" aria-label="' +
        escapeHtml(cfg.title) +
        '">' +
        '<header class="lcw-header">' +
        '<div class="lcw-brand">' +
        '<div class="lcw-avatar">' +
        ICONS.book +
        '</div>' +
        '<div class="lcw-titles">' +
        '<h2 class="lcw-title">' +
        escapeHtml(cfg.title) +
        '</h2>' +
        '<p class="lcw-subtitle">' +
        escapeHtml(cfg.subtitle) +
        '</p>' +
        '</div>' +
        '</div>' +
        '<div class="lcw-actions">' +
        '<button type="button" class="lcw-icon-btn lcw-theme-btn" title="Toggle theme">' +
        (this._theme === 'dark' ? ICONS.sun : ICONS.moon) +
        '</button>' +
        '<button type="button" class="lcw-icon-btn lcw-clear-btn" title="Clear chat" aria-label="Clear chat">' +
        ICONS.trash +
        '</button>' +
        '<button type="button" class="lcw-icon-btn lcw-close-btn" title="Close" aria-label="Close sidebar">' +
        ICONS.close +
        '</button>' +
        '</div>' +
        '</header>' +
        '<div class="lcw-messages" aria-live="polite"></div>' +
        '<form class="lcw-form">' +
        '<textarea class="lcw-input" rows="1" maxlength="1000" placeholder="Ask a library question..." aria-label="Message"></textarea>' +
        '<button type="submit" class="lcw-send" aria-label="Send message">' +
        ICONS.send +
        '</button>' +
        '</form>' +
        '<div class="lcw-footer-note">FAQ MVP &bull; English &amp; Hinglish</div>' +
        '</aside>';

      this._triggerBtn = root.querySelector('.lcw-trigger');
      this._backdropEl = root.querySelector('.lcw-backdrop');
      this._messagesEl = root.querySelector('.lcw-messages');
      this._formEl = root.querySelector('.lcw-form');
      this._inputEl = root.querySelector('.lcw-input');
      this._sendBtn = root.querySelector('.lcw-send');
      this._themeBtn = root.querySelector('.lcw-theme-btn');
      this._clearBtn = root.querySelector('.lcw-clear-btn');
      this._closeBtn = root.querySelector('.lcw-close-btn');

      var self = this;
      this._triggerBtn.addEventListener('click', function () {
        self.open();
      });
      this._backdropEl.addEventListener('click', function () {
        self.close();
      });
      this._closeBtn.addEventListener('click', function () {
        self.close();
      });
      this._themeBtn.addEventListener('click', function () {
        self.setTheme(self._theme === 'dark' ? 'light' : 'dark');
      });
      this._clearBtn.addEventListener('click', function () {
        self._messages = [];
        saveHistory(self._messages);
        self._renderMessages();
      });

      this._inputEl.addEventListener('input', function () {
        self._autoResizeInput();
      });

      this._inputEl.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          self._handleSubmit();
        }
      });

      this._formEl.addEventListener('submit', function (event) {
        event.preventDefault();
        self._handleSubmit();
      });
    }

    _autoResizeInput() {
      var el = this._inputEl;
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 110) + 'px';
    }

    _renderMessages() {
      var container = this._messagesEl;
      if (!container) return;
      container.innerHTML = '';

      // Greeting bubble
      this._appendBubble('bot', this._config.greeting, false);

      // Starter chips only when conversation is fresh
      if (this._messages.length === 0 && this._config.starters.length > 0) {
        var startersWrap = document.createElement('div');
        startersWrap.className = 'lcw-starters';
        var self = this;
        this._config.starters.forEach(function (label) {
          var chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'lcw-chip';
          chip.textContent = label;
          chip.addEventListener('click', function () {
            self._sendMessage(label);
          });
          startersWrap.appendChild(chip);
        });
        container.appendChild(startersWrap);
      }

      for (var i = 0; i < this._messages.length; i++) {
        var msg = this._messages[i];
        this._appendBubble(
          msg.role === 'user' ? 'user' : 'bot',
          msg.text,
          false
        );
      }

      this._scrollToBottom();
    }

    _appendBubble(type, text, isError) {
      var row = document.createElement('div');
      row.className = 'lcw-row ' + type + (isError ? ' error' : '');
      var bubble = document.createElement('div');
      bubble.className = 'lcw-bubble';

      if (type === 'user') {
        bubble.textContent = text;
      } else {
        bubble.innerHTML = renderMarkdown(text);
      }

      row.appendChild(bubble);
      this._messagesEl.appendChild(row);
      this._scrollToBottom();
      return row;
    }

    _appendTypingIndicator() {
      var row = document.createElement('div');
      row.className = 'lcw-row bot lcw-typing-row';
      row.innerHTML =
        '<div class="lcw-bubble"><div class="lcw-typing" aria-label="Assistant is typing">' +
        '<span class="lcw-dot"></span><span class="lcw-dot"></span><span class="lcw-dot"></span>' +
        '</div></div>';
      this._messagesEl.appendChild(row);
      this._scrollToBottom();
      return row;
    }

    _scrollToBottom() {
      if (this._messagesEl) {
        this._messagesEl.scrollTop = this._messagesEl.scrollHeight;
      }
    }

    _setLoading(loading) {
      this._isLoading = loading;
      if (this._sendBtn) this._sendBtn.disabled = loading;
      if (this._inputEl) this._inputEl.disabled = loading;
    }

    _handleSubmit() {
      if (this._isLoading || !this._inputEl) return;
      var text = this._inputEl.value.trim();
      if (!text) return;
      this._inputEl.value = '';
      this._autoResizeInput();
      this._sendMessage(text);
    }

    async _sendMessage(text) {
      if (this._isLoading) return;

      // Remove starter chips once the user sends a message
      var startersEl = this._messagesEl.querySelector('.lcw-starters');
      if (startersEl) startersEl.remove();

      var historyPayload = this._messages.slice(-MAX_CONTEXT_MESSAGES);

      this._messages.push({ role: 'user', text: text });
      saveHistory(this._messages);
      this._appendBubble('user', text, false);

      this._setLoading(true);
      var typingRow = this._appendTypingIndicator();

      try {
        var response = await fetch(this._config.apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: historyPayload,
          }),
        });

        var data = null;
        try {
          data = await response.json();
        } catch (_err) {
          data = null;
        }

        if (typingRow && typingRow.parentNode) {
          typingRow.parentNode.removeChild(typingRow);
        }

        if (!response.ok) {
          var errorText =
            (data && data.error) ||
            'Something went wrong while contacting the library assistant.';
          this._appendBubble('bot', errorText, true);
          return;
        }

        var reply =
          (data && typeof data.reply === 'string' && data.reply.trim()) ||
          'Sorry, I could not generate a response right now.';

        this._messages.push({ role: 'model', text: reply });
        saveHistory(this._messages);
        this._appendBubble('bot', reply, false);
      } catch (_err) {
        if (typingRow && typingRow.parentNode) {
          typingRow.parentNode.removeChild(typingRow);
        }
        this._appendBubble(
          'bot',
          'Could not reach the chatbot server. Please check your connection and try again.',
          true
        );
      } finally {
        this._setLoading(false);
        if (this._isOpen && this._inputEl) {
          this._inputEl.focus();
        }
      }
    }
  }

  function mountWidget() {
    if (!customElements.get(TAG_NAME)) {
      customElements.define(TAG_NAME, LibraryChatWidgetElement);
    }

    var existing = document.querySelector(TAG_NAME);
    if (existing) return existing;

    var el = document.createElement(TAG_NAME);
    document.body.appendChild(el);

    window.LibraryChatWidget = {
      open: function () {
        el.open();
      },
      close: function () {
        el.close();
      },
      toggle: function () {
        el.toggle();
      },
      setTheme: function (theme) {
        el.setTheme(theme);
      },
    };

    return el;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountWidget, { once: true });
  } else {
    mountWidget();
  }
})();
