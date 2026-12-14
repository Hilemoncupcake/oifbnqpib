// Shared pieces for cards, questions and answer feedback.
const ExerciseUI = {
  header(label, index, total) {
    return `
      <div class="session-phase-label study-heading">
        <span>${label}</span>
        <span class="study-count">${index + 1} of ${total}</span>
      </div>
      <div class="study-track" aria-hidden="true">
        <div style="width:${100 * (index + 1) / total}%"></div>
      </div>`;
  },

  speaker(text, opts) {
    return Speech.supported() && text ? Speech.button(text, opts) : '';
  },

  favourite(word) {
    const saved = SessionManager.state?.progressMap?.[word.id]?.isFavorite;
    return LibraryUI.favouriteButton(word, saved);
  },

  bindExtras(root) {
    Speech.bind(root);
    const star = root.querySelector('.library-star');
    if (star) star.addEventListener('click', () => LibraryUI.toggleFavourite(star));
  },

  example(word) {
    if (!word.exampleSentence) return '';
    return `<div class="study-example">
      <span>${QuizGenerator.highlightHeadword(word.term, word.exampleSentence)}</span>
      ${this.speaker(word.exampleSentence, { rate: 0.8 })}
    </div>`;
  }
};

// One listener per app, regardless of how often the user revisits a question.
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.repeat || event.isComposing ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      event.target.closest('input,textarea,select,[contenteditable]') ||
      document.querySelector('.modal-overlay,dialog[open]')) return;

  const screen = document.querySelector('#today-screen:not(.hidden)');
  if (!screen) return;
  let target;
  if (/^[1-4]$/.test(event.key)) {
    target = screen.querySelector(`.quiz-option[data-index="${Number(event.key) - 1}"]`);
  } else if (event.key === ' ' && !event.target.closest('button,a')) {
    target = screen.querySelector('#flashcard-next-btn, #quiz-continue-btn');
  }
  if (!target || target.disabled || target.classList.contains('disabled')) return;
  event.preventDefault();
  target.click();
});

const FlashcardUI = {
  render(container, words, currentIndex, settings) {
    const word = words[currentIndex];
    const nextLabel = currentIndex < words.length - 1 ? 'Next word' : 'Start quiz';
    const german = settings.showGermanHints && word.germanHint ? `
      <details class="study-translation" ${settings.showGermanHints ? 'open' : ''}>
        <summary>German hint ${icon('chevron-down', 16)}</summary>
        <span lang="de">${word.germanHint}</span>
      </details>` : '';

    container.innerHTML = `
      ${ExerciseUI.header('New words', currentIndex, words.length)}
      <article id="active-flashcard" class="study-card" aria-labelledby="study-headword">
        <div class="study-tools">${Components.categoryBadge(word.categoryKey)}${ExerciseUI.favourite(word)}</div>
        <div class="study-body">
          <div class="study-term">
            <h1 id="study-headword" tabindex="-1">${word.term}</h1>
            ${ExerciseUI.speaker(word.term)}
          </div>
          <div class="study-meta">${[word.partOfSpeech, word.register, word.ipa].filter(Boolean).join(' · ')}</div>
          <div id="study-meaning" hidden aria-live="polite">
            <p class="study-definition">${word.definition}</p>
            ${ExerciseUI.example(word)}
            <dl class="study-notes">
              ${word.collocations?.length ? `<dt>Common phrases</dt><dd>${word.collocations.join(' · ')}</dd>` : ''}
              ${word.synonyms?.length ? `<dt>Synonyms</dt><dd>${word.synonyms.join(', ')}</dd>` : ''}
              ${word.usageNote ? `<dt>Usage</dt><dd>${word.usageNote}</dd>` : ''}
            </dl>
            ${german}
          </div>
        </div>
        <button type="button" class="study-flip" aria-expanded="false" aria-controls="study-meaning">
          ${icon('repeat', 16)} <span>Flip card</span>
        </button>
      </article>
      <div class="study-nav">
        <button type="button" class="btn-primary" id="flashcard-next-btn" aria-controls="study-meaning" aria-keyshortcuts="Space">
          Reveal meaning ${icon('eye', 19)}
        </button>
        <button type="button" class="btn-text flashcard-known" id="flashcard-known-btn">
          ${icon('check', 17)} I already know this
        </button>
      </div>`;

    const card = container.querySelector('#active-flashcard');
    const flip = card.querySelector('.study-flip');
    const meaning = card.querySelector('#study-meaning');
    const nextBtn = container.querySelector('#flashcard-next-btn');
    let seen = false;
    const toggle = () => {
      const open = meaning.hidden;
      meaning.hidden = !open;
      card.classList.toggle('flipped', open);
      flip.setAttribute('aria-expanded', String(open));
      flip.querySelector('span').textContent = open ? 'Hide meaning' : 'Flip card';
      seen = true;
      nextBtn.removeAttribute('aria-controls');
      nextBtn.innerHTML = `${nextLabel} ${icon('arrow-right', 19)}`;
    };

    // The full surface is tappable. Audio, favourites and selecting text never flip the card.
    card.addEventListener('click', event => {
      if (event.target.closest('button:not(.study-flip),details') ||
          (!event.target.closest('.study-flip') && window.getSelection()?.isCollapsed === false)) return;
      toggle();
    });

    // The caller handles advancing. The first click must reveal the word first.
    nextBtn.addEventListener('click', event => {
      if (seen) return;
      event.stopImmediatePropagation();
      toggle();
    });
    container.querySelector('#flashcard-known-btn').addEventListener('click', () => {
      nextBtn.disabled = true;
    }, { once: true });
    ExerciseUI.bindExtras(card);
    card.querySelector('h1').focus({ preventScroll: true });
  }
};
