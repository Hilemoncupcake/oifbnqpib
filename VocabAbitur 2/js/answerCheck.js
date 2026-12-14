// Answer checking for typed (productive) questions (Phase 3).
// Tolerant of case, accents, spacing, common UK/US spelling variants, and
// single-character typos on longer words.
const AnswerCheck = {
  normalise(s) {
    return (s == null ? '' : String(s))
      .trim()
      .toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '') // strip accents
      .replace(/[‘’]/g, "'")
      .replace(/[‐‑–]/g, '-')
      .replace(/[“”"]/g, '')
      .replace(/[,!?.]+$/, '')
      .replace(/\s+/g, ' ').trim();
  },

  levenshtein(a, b) {
    a = a || ''; b = b || '';
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      [prev, curr] = [curr, prev];
    }
    return prev[n];
  },

  // Match established spelling variants without turning "for" into "four",
  // "premise" into "premize" or "compelling" into "compeling".
  _canonicalSpelling(s) {
    return s
      .replace(/\b(analy|paraly|cataly)z(?=e[ds]?\b|ing\b)/g, '$1s')
      .replace(/\b([a-z]+)ization(s?)\b/g, '$1isation$2')
      .replace(/\b(capital|categor|contextual|destabil|emphas|epitom|equal|galvan|general|global|harmon|hypothes|item|jeopard|marginal|maxim|mobil|organ|polar|recogn|reorgan|revolution|scrutin|stigmat|summar|synthes|tantal|theor|urban)iz(?=e[ds]?\b|ing\b|able\b)/g, '$1is')
      .replace(/\b(behavi|cand|clam|col|endeav|fav|flav|harb|hon|hum|lab|neighb|rum|sav)our/g, '$1or')
      .replace(/\b(cent|theat|met|lit)re(s?)\b/g, '$1er$2')
      .replace(/\b(catal|monol|dial)ogue(s?)\b/g, '$1og$2')
      .replace(/\b(defen|offen|preten)ce(s?)\b/g, '$1se$2')
      .replace(/\b(travel|cancel|fuel|shrivel|gruel|label)l(?=ing\b|ed\b|ers?\b)/g, '$1');
  },

  // Infinitives may omit "to". Fixed phrases such as "to a lesser extent" keep it.
  _stripTo(norm) {
    return norm.replace(/^to\s+(?!(?:a|an|the|all|some|what|which|this|that)\b)/i, '');
  },

  check(input, expected, alternatives = []) {
    const canonical = value => this._canonicalSpelling(this._stripTo(this.normalise(value)));
    const typed = canonical(input);
    if (!typed) return { verdict: 'wrong', matched: null };

    for (const candidate of [expected, ...alternatives]) {
      if (candidate && typed === canonical(candidate)) return { verdict: 'exact', matched: candidate };
    }

    // Only the intended answer earns spelling tolerance. A near miss on
    // a synonym need not have anything to do with the term being learnt.
    const wanted = canonical(expected);
    if (wanted.length >= 5 && Math.abs(typed.length - wanted.length) <= 1) {
      const i = [...typed].findIndex((ch, index) => ch !== wanted[index]);
      const transposed = i !== -1 && typed.length === wanted.length &&
        typed[i] === wanted[i + 1] && typed[i + 1] === wanted[i] &&
        typed.slice(i + 2) === wanted.slice(i + 2);
      if (transposed || this.levenshtein(typed, wanted) === 1) {
        return { verdict: 'typo', matched: expected };
      }
    }
    return { verdict: 'wrong', matched: null };
  }
};
