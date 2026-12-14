const CATEGORIES = {
  eloquent: { name: 'Sophisticated Alternatives', color: 'var(--cat-eloquent)' },
  argumentation: { name: 'Argumentation & Rhetoric', color: 'var(--cat-argumentation)' },
  academic: { name: 'Academic & Analytical', color: 'var(--cat-academic)' },
  descriptive: { name: 'Descriptive & Expressive', color: 'var(--cat-descriptive)' },
  idiomatic: { name: 'Idiomatic & Figurative', color: 'var(--cat-idiomatic)' },
  abstract: { name: 'Abstract & Conceptual', color: 'var(--cat-abstract)' },
  conversational: { name: 'Conversational Elevators', color: 'var(--cat-conversational)' },
  politics: { name: 'Politics & Government', color: 'var(--cat-politics)' },
  society: { name: 'Society & Identity', color: 'var(--cat-society)' },
  global: { name: 'Global Issues', color: 'var(--cat-global)' },
  literature: { name: 'Literature & Culture', color: 'var(--cat-literature)' },
  phrasing: { name: 'Essay Craft & Phrasing', color: 'var(--cat-phrasing)' }
};

const Components = {
  categoryBadge(categoryKey) {
    const cat = CATEGORIES[categoryKey] || { name: categoryKey, color: 'var(--text-tertiary)' };
    return `<span class="category-badge" style="background: color-mix(in srgb, ${cat.color} 12%, var(--bg-card)); color: ${cat.color}">${cat.name}</span>`;
  },

  progressRing(percentage, size = 60, strokeWidth = 5, color = 'var(--accent)') {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percentage / 100) * circumference;

    return `
      <div class="progress-ring" style="width:${size}px;height:${size}px">
        <svg width="${size}" height="${size}">
          <circle class="progress-ring-bg" cx="${size/2}" cy="${size/2}" r="${radius}" stroke-width="${strokeWidth}"/>
          <circle class="progress-ring-fill" cx="${size/2}" cy="${size/2}" r="${radius}" stroke-width="${strokeWidth}"
            stroke="${color}" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"/>
        </svg>
        <span class="progress-ring-text">${Math.round(percentage)}%</span>
      </div>
    `;
  },

  streakDisplay(count) {
    return `
      <div class="streak-display">
        <span class="streak-flame">${icon('flame', 24)}</span>
        <span>${count} day${count !== 1 ? 's' : ''}</span>
      </div>
    `;
  },

  wordRow(word, progress, showGerman = false) {
    const category = CATEGORIES[word.categoryKey];
    const stage = Learning.level(progress);
    const hint = showGerman && word.germanHint;
    return `
      <li class="library-entry" data-word-id="${word.id}">
        <button class="library-word" type="button" aria-haspopup="dialog">
          <span class="library-name">
            <strong>${word.term}</strong>
            <span class="library-seen" ${progress?.sightings ? '' : 'hidden'} title="Seen in context">${icon('eye', 14)}</span>
            <small ${hint ? 'lang="de"' : ''}>${hint || word.partOfSpeech}</small>
          </span>
          <span class="library-definition">${word.definition}</span>
          <span class="library-topic" style="--topic-color:${category.color}">${category.name}</span>
          <span class="library-stage" data-stage="${Number(stage)}">${progress?.isNew ? 'New' : Learning.levels[stage]}</span>
        </button>
        ${LibraryUI.favouriteButton(word, progress?.isFavorite)}
      </li>`;
  },

  // An in-app confirmation sheet. Resolves true (confirm) or false (cancel /
  // tap outside). Nicer than window.confirm, and consistent with the app's sheets.
  confirmSheet({ title, message = '', confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false }) {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.innerHTML = `
        <div class="modal-sheet confirm-sheet">
          <div class="modal-handle"></div>
          <div class="confirm-title">${title}</div>
          ${message ? `<div class="confirm-message">${message}</div>` : ''}
          <button class="${danger ? 'btn-danger' : 'btn-primary'} confirm-yes">${confirmLabel}</button>
          <button class="btn-text confirm-no">${cancelLabel}</button>
        </div>`;
      document.body.appendChild(overlay);
      requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add('active')));
      const done = (val) => {
        overlay.classList.remove('active');
        setTimeout(() => overlay.remove(), 350);
        resolve(val);
      };
      overlay.addEventListener('click', (e) => { if (e.target === overlay) done(false); });
      overlay.querySelector('.confirm-yes').addEventListener('click', () => done(true), { once: true });
      overlay.querySelector('.confirm-no').addEventListener('click', () => done(false), { once: true });
    });
  },

  modal(contentHtml) {
    return `
      <div class="modal-overlay" id="word-modal">
        <div class="modal-sheet">
          <button class="modal-close" id="modal-close" aria-label="Close">×</button>
          <div class="modal-handle"></div>
          ${contentHtml}
        </div>
      </div>
    `;
  },

  wordDetail(word, progress, showGerman) {
    const accuracy = progress.totalReviews > 0
      ? Math.round((progress.correctReviews / progress.totalReviews) * 100) + '%'
      : '—';
    const due = new Date(progress.nextReviewDate);
    const nextReview = progress.isNew ? 'Not started' :
      due.toDateString() === new Date().toDateString() ? 'Today' :
      due < new Date() ? 'Due now' : due.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const usage = [
      ['Synonyms', word.synonyms?.join(', ')],
      ['Antonyms', word.antonyms?.join(', ')],
      ['Common patterns', word.collocations?.join(' · ')],
      ['Word forms', Object.entries(word.wordForms || {}).map(([pos, form]) =>
        `${form} <small>(${pos})</small>`).join(' · ')],
      ['Usage', word.usageNote]
    ];
    return `
      <article class="word-detail">
        ${this.categoryBadge(word.categoryKey)}
        <header>
          <h2 id="detail-term">${word.term}</h2>
          ${Speech.supported() ? Speech.button(word.term) : ''}
          ${LibraryUI.favouriteButton(word, progress.isFavorite)}
        </header>
        <p class="detail-type">${[word.partOfSpeech, word.ipa, word.register].filter(Boolean).join(' · ')}</p>
        <p>${word.definition}</p>
        ${showGerman && word.germanHint ? `
          <details class="detail-translation" ${showGerman ? 'open' : ''}>
            <summary>German hint</summary>
            <p lang="de">${word.germanHint}</p>
          </details>` : ''}
        ${word.exampleSentence ? `
          <p class="detail-example">${QuizGenerator.highlightHeadword(word.term, word.exampleSentence)}</p>` : ''}
        <dl>
          ${usage.filter(([, content]) => content).map(([label, content]) => `<dt>${label}</dt><dd>${content}</dd>`).join('')}
          ${progress.personalSentence ? '<dt>My sentence</dt><dd id="detail-sentence"></dd>' : ''}
        </dl>
        <div class="detail-stats">
          <div>Stage<strong>${progress.isNew ? 'New' : Learning.levels[Learning.level(progress)]}</strong></div>
          <div>Accuracy<strong>${accuracy}</strong></div>
          <div>Next review<strong>${nextReview}</strong></div>
        </div>
        <button class="btn-secondary" id="sighting-btn" aria-expanded="false" aria-controls="sighting-form">
          ${icon('eye', 18)} Seen in context${progress.sightings ? ` · ${Number(progress.sightings)}` : ''}
        </button>
        <form class="detail-sighting hidden" id="sighting-form">
          <label for="sighting-where">Where did you see or hear it? (optional)</label>
          <input type="text" id="sighting-where" placeholder="e.g. a newspaper article" autocapitalize="sentences" autocomplete="off">
          <button class="btn-primary" id="sighting-save" type="submit">Save sighting</button>
        </form>
        <div class="detail-sightings" aria-live="polite"></div>
      </article>`;
  }
};
