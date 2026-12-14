// Optional AI feedback on written sentences (Phase 10).
//
// This is the ONE part of the app that costs money per use, so it is OFF by
// default and the app stays fully usable without it, forever. It is also the
// only networked module besides backup — every failure path here falls back
// silently to the offline Phase 5 flow (model answer + self-rating).
//
// Provider-agnostic on purpose. Claude (Anthropic) and Gemini (Google) — and
// any future API — share ONE interface via the PROVIDERS registry below.
// Switching providers is a single change in Settings; nothing else moves.
const AI = {
  TIMEOUT_MS: 8000,   // brief says fail after 8s
  settings: null,

  // --- Provider registry -------------------------------------------------
  // Each entry knows how to (a) build a raw fetch request for its API and
  // (b) pull the plain-text answer back out of that API's JSON shape. To add
  // a provider (OpenAI, Mistral, a local server, ...) add an entry here and
  // it appears in the Settings dropdown automatically — no other file changes.
  PROVIDERS: {
    anthropic: {
      id: 'anthropic',
      label: 'Claude (Anthropic)',
      defaultModel: 'claude-haiku-4-5',   // small + cheap, per the brief
      keyPlaceholder: 'sk-ant-… paste key',
      keyHint: 'Create a key at console.anthropic.com. Uses a small, cheap model.',
      buildRequest(prompt, key, model) {
        return {
          url: 'https://api.anthropic.com/v1/messages',
          options: {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-api-key': key,
              'anthropic-version': '2023-06-01',
              // Required to call the Messages API directly from a browser page.
              'anthropic-dangerous-direct-browser-access': 'true'
            },
            body: JSON.stringify({
              model,
              max_tokens: 300,
              messages: [{ role: 'user', content: prompt }]
            })
          }
        };
      },
      extractText(data) {
        return data && Array.isArray(data.content) && data.content[0] && data.content[0].text;
      }
    },

    gemini: {
      id: 'gemini',
      label: 'Gemini (Google)',
      defaultModel: 'gemini-2.0-flash',   // small + cheap (free tier available)
      keyPlaceholder: 'AIza… paste key',
      keyHint: 'Create a key at aistudio.google.com/apikey. The Flash model has a free tier.',
      buildRequest(prompt, key, model) {
        return {
          // Model goes in the path; the key goes in a header, never the URL query.
          url: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          options: {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-goog-api-key': key
            },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { maxOutputTokens: 400, responseMimeType: 'application/json' }
            })
          }
        };
      },
      extractText(data) {
        const c = data && data.candidates && data.candidates[0];
        const parts = c && c.content && c.content.parts;
        return parts && parts[0] && parts[0].text;
      }
    }
  },

  // --- Lifecycle ---------------------------------------------------------
  init(settings) { this.settings = settings; },
  applySettings(settings) { this.settings = settings; },

  provider() {
    const id = (this.settings && this.settings.aiProvider) || 'anthropic';
    return this.PROVIDERS[id] || this.PROVIDERS.anthropic;
  },

  keyFor(providerId) {
    if (!this.settings) return null;
    return providerId === 'gemini' ? this.settings.geminiApiKey : this.settings.anthropicApiKey;
  },

  // Enabled only when the toggle is on AND the chosen provider has a key.
  isEnabled() {
    if (!this.settings || !this.settings.aiEnabled) return false;
    return !!this.keyFor(this.provider().id);
  },

  // --- Evaluation --------------------------------------------------------
  _prompt(word, text, topic) {
    const note = word.usageNote ? ` Usage note for the target word: ${word.usageNote}.` : '';
    const reg = word.register ? ` Intended register: ${word.register}.` : '';
    return [
      'You are an examiner for written academic English at C1/C2 level (German Abitur).',
      `A learner had to use the word or phrase "${word.term}"${topic ? ` on the topic "${topic}"` : ''} in a single sentence.`,
      `Their sentence: "${text}"`,
      `Judge precision and register fit for written academic English — not whether it sounds impressive.${note}${reg}`,
      'Reply with ONLY a JSON object (no markdown, no prose) with exactly these keys:',
      '{"verdict":"good|ok|off","idiomatic":true|false,"registerFit":"short phrase","comment":"max 2 sentences","betterVersion":"one improved sentence"}'
    ].join('\n');
  },

  // Returns the structured feedback, or null on ANY failure — no key, no
  // network, timeout, error status, unparseable response. Never throws.
  async evaluateSentence(word, text, topic) {
    if (!this.isEnabled()) return null;
    const provider = this.provider();
    const key = this.keyFor(provider.id);
    const model = (this.settings && this.settings.aiModel) || provider.defaultModel;
    try {
      const raw = await this._call(provider, this._prompt(word, text, topic), key, model);
      return this._parse(raw);
    } catch (e) {
      return null;
    }
  },

  async _call(provider, prompt, key, model) {
    const { url, options } = provider.buildRequest(prompt, key, model);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.TIMEOUT_MS);
    try {
      const res = await fetch(url, Object.assign({ signal: controller.signal }, options));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const out = provider.extractText(data);
      if (!out) throw new Error('empty response');
      return out;
    } finally {
      clearTimeout(timer);
    }
  },

  // Defensive parse: models sometimes wrap JSON in prose or ```json fences.
  _parse(raw) {
    if (!raw) return null;
    const s = String(raw);
    const first = s.indexOf('{');
    const last = s.lastIndexOf('}');
    if (first === -1 || last === -1 || last < first) return null;
    let obj;
    try { obj = JSON.parse(s.slice(first, last + 1)); } catch (e) { return null; }
    if (!obj || typeof obj !== 'object') return null;
    const verdict = ['good', 'ok', 'off'].indexOf(obj.verdict) !== -1 ? obj.verdict : 'ok';
    return {
      verdict,
      idiomatic: !!obj.idiomatic,
      registerFit: typeof obj.registerFit === 'string' ? obj.registerFit : '',
      comment: typeof obj.comment === 'string' ? obj.comment : '',
      betterVersion: typeof obj.betterVersion === 'string' ? obj.betterVersion : ''
    };
  },

  // A minimal round-trip for the Settings "Test key" button.
  async test(providerId, key, model) {
    const provider = this.PROVIDERS[providerId];
    if (!provider) return { ok: false, error: 'Unknown provider.' };
    if (!key) return { ok: false, error: 'Enter a key first.' };
    try {
      await this._call(provider, 'Reply with the single word OK.', key, model || provider.defaultModel);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'Request failed.' };
    }
  }
};
