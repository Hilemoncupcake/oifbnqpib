// Short original practice texts in COURSE order. No connection or answer key needed.
const BuilderUI = {
  extracts: [
    {
      genre: 'Short story',
      lines: [
        'At Sunday lunch my father passed me the salt and the family business.',
        'Mum had already ordered a brass plate with my name on it.',
        'Under the table I folded the letter from the dance school into a smaller and smaller square.'
      ],
      task: 'How does the narrator show the pressure to meet family expectations?',
      hint: 'Who makes each decision? Look at the two things the father passes across the table.',
      reading: 'Pairing a business with the salt makes a life decision sound routine. Only the narrator and the reader see the shrinking letter, a private sign of how little space remains for a different future.',
      terms: ['first-person narration', 'symbolic meaning', 'internal conflict']
    },
    {
      genre: 'Debate speech',
      lines: [
        'I belong to Cardiff when I cheer from the stands.',
        'I belong to Wales when I speak the language my grandmother taught me.',
        'I belong to Britain when I vote in a general election.',
        'Which of these loyalties would you have me surrender?'
      ],
      task: 'How does the speaker challenge the idea that identities compete?',
      hint: 'Compare the first three openings with the final question. When does the listener enter the argument?',
      reading: 'The repeated “I belong” gives each identity equal weight. The switch to “you” puts the listener in the uncomfortable position of taking one of those identities away.',
      terms: ['anaphora', 'rhetorical question', 'direct address']
    },
    {
      genre: 'School editorial',
      lines: [
        'By breakfast the clip had crossed the entire school.',
        'By lunch we had judged a teacher on six seconds of sound.',
        'By evening we knew the voice was fake.',
        'The correction made it as far as the second row.'
      ],
      task: 'How does the editorial make its readers reconsider sharing a clip?',
      hint: 'Trace the times of day. Compare how far the first and last messages travel.',
      reading: 'Three time markers accelerate the spread of the clip. The abrupt final image of the second row makes the correction seem painfully small. “We” gives the school community a share of the responsibility.',
      terms: ['parallelism', 'inclusive pronoun', 'anticlimax']
    },
    {
      genre: 'Campaign speech',
      lines: [
        'Picture two students standing at the same college gate, both holding letters of admission.',
        'One lives across the street. The other has taken three buses and lost a shift at work.',
        'We call that gate an open door. How far did each student have to walk to reach it?'
      ],
      task: 'How does the speaker question the promise of equal opportunity?',
      hint: 'Think about what an open door usually promises and what the second student has already paid.',
      reading: 'The shared gate initially makes the students look equal. The different journeys shift attention towards costs that admission figures conceal, inviting voters to reconsider what access means.',
      terms: ['extended metaphor', 'direct address', 'symbolic contrast']
    },
    {
      genre: 'Satirical review',
      lines: [
        'Our orchestra has taken a heroic step towards opening its doors to everyone.',
        'The new brochure is free. The cheapest seat still costs a week’s groceries.',
        'I shall enjoy looking at the violinist on the cover.'
      ],
      task: 'How does the reviewer use humour to question access to the arts?',
      hint: 'Try reading “heroic” aloud. What sort of praise do you expect to follow?',
      reading: '“Heroic” raises expectations that the free brochure fails to meet. The speaker settles for looking at a musician, a dry joke that exposes the gap between publicity and genuine access.',
      terms: ['overstatement', 'wry', 'to expose the absurdity of']
    },
    {
      genre: 'Open letter',
      lines: [
        'Your label tells me to wash this shirt at thirty degrees.',
        'It tells me to keep it out of the sun. It tells me to iron it inside out.',
        'Could you spare one more line to tell me who stitched it and what they earned?'
      ],
      task: 'How does the writer turn a routine purchase into a question of responsibility?',
      hint: 'List the information the company supplies. What does the last sentence ask it to add?',
      reading: 'The list of precise instructions makes the silence about wages conspicuous. The polite request for “one more line” presents transparency as a modest demand that the company would struggle to refuse.',
      terms: ['enumeration', 'anaphora', 'target audience']
    },
    {
      genre: 'Memoir',
      lines: [
        'As a child in Belfast I knew the way home by the blue horse on the wall.',
        'Years later I learnt to read the words above its head. My neighbour told me why she always took the long way round.',
        'When the painters came, I asked them to leave the horse.'
      ],
      task: 'How does the adult narrator complicate a childhood memory of the mural?',
      hint: 'Whose route home changes the meaning of the horse? Consider what the last request leaves unsaid.',
      reading: 'The child sees a landmark where a neighbour sees a reason to take a detour. The adult request to save just the horse lets readers feel the difficulty of separating personal affection from a contested public message.',
      terms: ['retrospective narration', 'multiple perspectives', 'nostalgic']
    },
    {
      genre: 'Film diary',
      lines: [
        'The producer wants a wide shot of traffic in Lagos. I give him one.',
        'Then I take the camera inside a bus, past a sleeping tailor, to a girl editing a film on her phone.',
        'She looks up. “Can I show you how I would shoot this?”'
      ],
      task: 'How does the changing viewpoint challenge a familiar image of Lagos?',
      hint: 'Follow the camera from the road to the phone. Who might hold it next?',
      reading: 'Moving into the bus turns an anonymous crowd into individuals. The girl’s request to direct the next shot questions who gets to shape the audience’s view of the city.',
      terms: ['camera angle', 'focal point', 'narrative voice']
    },
    {
      genre: 'Council address',
      lines: [
        'We have fitted a clever little brain to every street lamp in town.',
        'It knows when to dim the lights. It knows when the pavement is empty.',
        'It cannot tell us why the last bus leaves before the night shift ends.',
        'That question is ours.'
      ],
      task: 'How does the speaker draw a boundary between technology and political choice?',
      hint: 'Track the verbs linked to the lamp. Who is included in “ours”?',
      reading: 'Giving the lamp a brain encourages admiration for its abilities. The change from “knows” to “cannot” sets a limit. The short final sentence returns responsibility to the councillors.',
      terms: ['personification', 'parallelism', 'inclusive pronoun']
    },
    {
      genre: 'Modern dramatic monologue',
      lines: [
        'The actor alone hears the last train depart.',
        '“Stay, little clock. I have a speech to make.',
        'Give me one minute more and I shall tell her.',
        'Give me one minute more.” The platform goes dark.'
      ],
      task: 'How does this original scene use dramatic language to stage hesitation?',
      hint: 'Compare the speaker’s requests with what the audience hears and sees. Would the pause work in a voice message?',
      reading: 'Addressing the clock dramatises a wish to control time. Repeating the request uses up precious seconds. Darkness gives the audience a silent answer and leaves the confession unfinished.',
      terms: ['apostrophe', 'stage directions', 'dramatic monologue']
    }
  ],

  sections: {
    essay: [
      ['Introduction', 'Set up the debate', 'Explain what is at stake. Give a clear answer that the rest of the essay will defend.', ['The question of whether', 'I would argue that']],
      ['Argument', 'Make your case', 'Develop one reason. Give a specific example and explain how it supports your claim.', ['One reason for this is that', 'For example,']],
      ['Objection', 'Test your position', 'Give the strongest objection a fair hearing. Explain where it changes your view or why your case still stands.', ['Critics might argue that', 'While this is a valid concern,']],
      ['Conclusion', 'Weigh the evidence', 'Return to the question. Say which consideration carries the most weight and what follows from it.', ['On balance,', 'What matters most is']]
    ],
    analysis: [
      ['Perspective', 'Whose voice do we hear?', 'Identify the text type and perspective. Make a claim about how they shape our view of the subject.', ['The extract explores', 'By adopting the perspective of']],
      ['Language', 'Find a revealing detail', 'Quote a few words. Name a device or describe a pattern and point out what is unusual about it.', ['The phrase', 'A striking contrast emerges between']],
      ['Effect', 'Explain the effect', 'Zoom in on a particular word. What does it suggest and how might that shape the audience’s response?', ['The word suggests', 'This may prompt the reader to']],
      ['Purpose', 'Connect form and intent', 'Link the effect to the writer’s possible purpose. Test your reading against the ending.', ['By ending on this note,', 'Taken together, these choices suggest that']]
    ]
  },

  count(text) {
    return text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length || 0;
  },

  matches(words, text) {
    // Match the same inflections as WriteCheck, normalising the long essay only once.
    const canonical = value => AnswerCheck._canonicalSpelling(AnswerCheck.normalise(value));
    const input = canonical(text);
    return input ? words.filter(w => [w.term, ...Object.values(w.wordForms || {})]
      .some(form => typeof form === 'string' && QuizGenerator.findHeadword(canonical(form), input))) : [];
  },

  feedback(analysis, parts, source) {
    const notes = [];
    const missing = this.sections[analysis ? 'analysis' : 'essay']
      .filter((_, i) => !parts[i].trim()).map(section => section[0]);
    if (missing.length) notes.push('Still to develop — ' + missing.join(', ') + '.');
    const text = parts.join(' ');
    if (analysis) {
      const quotes = [...text.matchAll(/[“"]([^"”]+)[”"]|‘([^’]+)’|(?:^|\s)'([^']+)'/gu)].map(m => m[1] || m[2] || m[3]);
      const normalise = value => value.toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();
      const passage = normalise(source);
      if (!quotes.length) notes.push('Quote a few words from the source and explain what they suggest.');
      else if (passage && quotes.some(q => !passage.includes(normalise(q)))) notes.push('Check your quotations against the source. At least one differs from the original wording.');
      if (!/\b(readers?|audiences?|listeners?|viewers?|us|we)\b/i.test(text)) notes.push('Name the audience and explain how one detail might influence their response.');
      if (!/\b(suggests?|implies|imply|highlights?|emphasises?|emphasizes?|invites?|evokes?|reveals?|challenges?|reinforces?)\b/i.test(text)) notes.push('Try an analytical verb such as “reveals” to connect a detail with your interpretation.');
    } else {
      if (!/\b(for (example|instance)|such as|consider|illustrat\w*|according to|case in point|evidence)\b/i.test(text)) notes.push('Can the reader spot your evidence? Introduce one concrete case with “For instance,” and explain why it matters.');
      if (!/\b(although|however|while|yet|but|despite|nevertheless|admittedly|critics|opponents|some (may|might|would))\b/i.test(text)) notes.push('Signal an opposing view explicitly, then respond to its strongest point.');
      if (!/\b(because|since|therefore|thus|consequently|as a result|this means|which means|so that)\b/i.test(text)) notes.push('Make the reasoning explicit. Connect a claim and its consequence with “therefore” or “as a result”.');
    }
    const unfinished = parts.findIndex(part => part.trim() && !/[.!?][”’"')\]]*$/.test(part.trim()));
    if (unfinished !== -1) notes.push('Check the final punctuation in “' + this.sections[analysis ? 'analysis' : 'essay'][unfinished][0] + '”.');
    if (!notes.length) notes.push(analysis ? 'Test a second reading of your quotation. Which interpretation best fits the ending?' : 'Read the opening and closing side by side. Does the conclusion answer the exact question you set up?');
    return notes;
  },
  // Each chapter has its own draft. The last slot is reserved for a custom prompt.
  async render(root, type, unit) {
    const analysis = type === 'analysis';
    const sections = this.sections[type];
    const custom = COURSE.length;
    const validUnit = i => Number.isInteger(i) && i >= 0 && i <= custom;
    const draftId = i => `draft_${type}_${i === custom ? 'custom' : i}`;
    const [words, writings] = await Promise.all([DB.getAll('words'), DB.getAll('writings')]);
    const drafts = new Map(writings.filter(row => row?.type === 'draft' && validUnit(row.unit)
        && row.id === draftId(row.unit) && typeof row.date === 'string' && Number.isFinite(Date.parse(row.date)))
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).map(row => [row.unit, row]));
    const find = selector => root.querySelector(selector);
    const string = value => typeof value === 'string' ? value : '';
    const getWords = labels => labels.map(label => words.find(w => w.term === label)).filter(Boolean);
    const options = COURSE.map(u => u.title).concat(analysis ? 'Use my own text' : 'Use my own question');
    const exercise = validUnit(unit) ? unit : drafts.keys().next().value ?? 0;
    const draft = drafts.get(exercise);
    const course = COURSE[exercise];
    const extract = analysis && this.extracts[exercise];
    const parts = sections.map((_, i) => Array.isArray(draft?.parts) ? string(draft.parts[i]) : '');
    if (draft && !parts.some(Boolean)) parts[0] = string(draft.text);
    let step = Number.isInteger(draft?.step) && draft.step >= 0 && draft.step <= sections.length ? draft.step : 0;
    let question = course ? extract?.task || course.question : string(draft?.question);
    let source = extract ? extract.lines.join(' ') : analysis ? string(draft?.source) : '';
    const text = () => parts.map(s => s.trim()).filter(Boolean).join('\n\n');
    const wordCount = () => {
      const n = this.count(text());
      return n + (n === 1 ? ' word' : ' words');
    };
    const customTerms = analysis
      ? ['narrative voice', 'authorial intent', 'target audience', 'figurative language']
      : ['thesis statement', 'supporting evidence', 'counterargument', 'on balance'];
    const essayTerms = [
      ['peer pressure', 'role model', 'fit in', 'self-expression'],
      ['national identity', 'devolution', 'referendum', 'cohesion'],
      ['deepfake', 'media literacy', 'go viral', 'content moderation'],
      ['equal opportunity', 'wealth gap', 'residential segregation', 'intergenerational poverty'],
      ['public funding', 'artistic merit', 'elitist', 'outreach programme'],
      ['supply chain', 'fair trade', 'living standards', 'migrant worker'],
      ['mural', 'the Troubles', 'peace wall', 'reconciliation'],
      ['Nollywood', 'megacity', 'informal economy', 'challenge stereotypes'],
      ['energy transition', 'net zero', 'carbon pricing', 'climate justice'],
      ['adaptation', 'wordplay', 'dramatic irony', 'double meaning']
    ];
    const bank = getWords(course ? extract?.terms || essayTerms[exercise] : customTerms);
    const confirmed = new Set();
    let latest = Promise.resolve();
    let saving = false;

    root.innerHTML = `<div class="builder">
      <section class="builder-brief card" aria-label="Assignment">
        <div class="builder-line"><label for="builder-unit" class="builder-label">Writing topic</label>
          <button type="button" class="btn-text" id="builder-jump">Go to draft ${icon('pen',14)}</button>
          <select id="builder-unit">${options.map((title, i) => `<option value="${i}" ${i === exercise ? 'selected' : ''}>${i === custom ? '' : (i+1) + '. '}${title}${drafts.has(i) ? ' · Draft' : ''}</option>`).join('')}</select>
        </div>
        ${course ? `<h2>${question}</h2>` : `
          <label class="builder-label">Your question<textarea rows="2" id="builder-question" placeholder="What question will you answer?"></textarea></label>
          ${analysis ? `<label class="builder-label">Your source text<textarea rows="7" id="builder-source" placeholder="Paste an extract here…"></textarea></label>` : ''}`}
        ${extract ? `<div class="builder-passage">
          <h3>${extract.genre} · Original practice text</h3>
          <ol>${extract.lines.map(line => `<li>${line}</li>`).join('')}</ol>
        </div><details><summary>Reading hint</summary><p>${extract.hint}</p></details>`
        : course ? `<p>${course.focus}</p>` : ''}
        ${bank.length ? `<div class="builder-bank"><h3>Useful vocabulary</h3><div class="builder-chips">
          ${bank.map((word, i) => `<button type="button" data-word="${i}" aria-haspopup="dialog">${word.term}</button>`).join('')}
        </div></div>` : ''}
      </section>
      <section class="builder-editor card" aria-label="Writing area">
        <div class="builder-line"><span id="builder-count"></span><span id="builder-status">${draft ? 'Draft restored' : 'Autosaves on this device'}</span></div>
        <nav class="builder-steps" aria-label="Writing steps">
          ${[...sections.map(s => s[0]), 'Review'].map((label, i) => `<button type="button" data-step="${i}" aria-label="${i+1}. ${label}"><b>${i+1}</b><span>${label}</span></button>`).join('')}
        </nav>
        <div class="builder-page"></div>
        <div class="builder-line"><button type="button" id="builder-reset" class="btn-text">Clear draft</button>
          <button type="button" id="builder-review" class="btn-text">Review draft ${icon('arrow-right',16)}</button></div>
      </section>
    </div>`;
    const status = find('#builder-status');
    const selector = find('#builder-unit');
    const reset = find('#builder-reset');
    const review = find('#builder-review');
    const steps = [...root.querySelectorAll('[data-step]')];
    const page = find('.builder-page');
    const update = () => {
      find('#builder-count').textContent = wordCount();
      reset.disabled = !drafts.has(exercise) && !text() && (course || !(question || source));
      steps.forEach((button, i) => {
        button.setAttribute('aria-current', i === step ? 'step' : 'false');
        button.classList.toggle('filled', !!parts[i]?.trim());
      });
    };
    function save() {
      if (saving) return;
      update();
      const entry = {
        id: draftId(exercise), type: 'draft', unit: exercise, date: new Date().toISOString(),
        step, parts: parts.slice(), text: text(), question, source
      };
      status.textContent = 'Saving…';
      const operation = DB.put('writings', entry).then(() => {
        drafts.set(exercise, entry);
        if (latest !== operation) return;
        status.textContent = 'Draft saved';
        const option = selector.options[exercise];
        if (!option.textContent.endsWith(' · Draft')) option.textContent += ' · Draft';
        update();
      }, () => {
        if (latest === operation) status.textContent = 'Could not save draft';
        throw new Error('Draft save failed');
      });
      latest = operation;
      operation.catch(() => {}); // Navigation also checks the latest write before switching topics.
    }
    const switchTopic = async next => {
      try {
        await latest;
        await this.render(root, type, next);
      } catch {
        selector.value = String(exercise);
        status.textContent = 'Save failed. Edit to retry.';
      }
    };
    selector.onchange = () => switchTopic(Number(selector.value));
    if (!course) {
      find('#builder-question').value = question;
      find('#builder-question').oninput = e => { question = e.target.value; save(); };
      if (analysis) {
        find('#builder-source').value = source;
        find('#builder-source').oninput = e => {
          source = e.target.value;
          save();
          if (step === sections.length) renderReview();
        };
      }
    }
    root.querySelectorAll('[data-word]').forEach(button => {
      button.onclick = () => LibraryUI.showWord(bank[Number(button.dataset.word)].id);
    });
    reset.onclick = async () => {
      const ok = await Components.confirmSheet({
        title: 'Clear this draft?', message: 'This will remove your work for this topic. Your other drafts and saved writing will stay available.',
        confirmLabel: 'Clear draft', danger: true
      });
      if (!ok) return;
      try {
        await DB.delete('writings', draftId(exercise));
        await this.render(root, type, exercise);
      } catch {
        status.textContent = 'Could not clear draft';
      }
    };
    const focusEditor = () => {
      find('.builder-editor').scrollIntoView({ block: 'start' });
      page.querySelector('h2').focus({ preventScroll: true });
    };
    find('#builder-jump').onclick = focusEditor;
    const jump = i => {
      if (saving || i === step) return;
      step = i;
      showStep();
      if (drafts.has(exercise) || text() || (!course && (source || question))) save();
      focusEditor();
    };
    steps.forEach((button, i) => button.onclick = () => jump(i));
    review.onclick = () => jump(sections.length);

    const showStep = () => {
      update();
      review.hidden = step >= sections.length - 1;
      if (step === sections.length) return renderReview();
      const [name, title, direction, starters] = sections[step];
      page.innerHTML = `<h3>${name} · ${step+1} of ${sections.length}</h3>
        <h2 tabindex="-1">${title}</h2><p>${direction}</p>
        <div class="builder-chips" aria-label="Sentence starters">
          ${starters.map((starter, i) => `<button type="button" data-starter="${i}">${starter} …</button>`).join('')}
        </div>
        <textarea rows="7" id="builder-input" aria-label="${name}" placeholder="Write your ${name.toLowerCase()}…" lang="en" spellcheck="true"></textarea>
        <div class="builder-actions">
          ${step ? '<button type="button" class="btn-secondary" id="builder-previous">Back</button>' : ''}
          <button type="button" class="btn-primary" id="builder-next">${step === sections.length-1 ? 'Review draft' : 'Next section'} ${icon('arrow-right',18)}</button>
        </div>`;
      const input = find('#builder-input');
      input.value = parts[step];
      input.oninput = () => {
        parts[step] = input.value;
        confirmed.clear();
        save();
      };
      page.querySelectorAll('[data-starter]').forEach(button => {
        button.onclick = () => {
          const start = input.selectionStart;
          const space = /\S$/.test(input.value.slice(0, start)) ? ' ' : '';
          input.setRangeText(space + starters[Number(button.dataset.starter)] + ' ', start, input.selectionEnd, 'end');
          input.focus();
          input.oninput();
        };
      });
      if (step) find('#builder-previous').onclick = () => jump(step - 1);
      find('#builder-next').onclick = () => jump(step + 1);
    };

    let cachedText;
    let cachedMatches;
    const renderReview = () => {
      const full = text();
      if (full !== cachedText) {
        cachedMatches = this.matches(words, full);
        cachedText = full;
      }
      const used = cachedMatches;
      const notes = this.feedback(analysis, parts, source);
      page.innerHTML = `<h2 tabindex="-1">Review your ${type}</h2>
        <div class="builder-paper"></div>
        <div class="builder-tips"><h3>Revision prompts</h3>
          <ul>${notes.map(note => `<li>${note}</li>`).join('')}</ul>
          <p>These checks look for wording and structure. You decide which changes improve the argument.</p>
        </div>
        ${extract ? `<details><summary>Compare with one possible reading</summary><p>${extract.reading}</p></details>` : ''}
        ${used.length ? `<div><h3>Vocabulary in your draft</h3><p>Tick only the terms you used correctly in your own writing to count them as applied.</p>
          <div class="builder-chips">${used.map((word, i) => `<label><input type="checkbox" data-used="${i}" ${confirmed.has(word.id) ? 'checked' : ''}><span></span></label>`).join('')}</div></div>` : ''}
        <div class="builder-actions"><button type="button" id="builder-edit" class="btn-secondary">Edit</button>
          <button type="button" id="builder-finish" class="btn-primary" ${this.count(full) ? '' : 'disabled'}>Save ${type} ${icon('check',18)}</button>
        </div>`;
      find('.builder-paper').textContent = full || 'Choose a section above to start writing.';
      const inputs = page.querySelectorAll('[data-used]');
      inputs.forEach((input, i) => {
        input.nextElementSibling.textContent = used[i].term;
        input.onchange = () => input.checked ? confirmed.add(used[i].id) : confirmed.delete(used[i].id);
      });
      find('#builder-edit').onclick = () => {
        const blank = parts.findIndex(part => !part.trim());
        jump(blank === -1 ? 0 : blank);
      };
      find('#builder-finish').onclick = async () => {
        if (saving || !full) return;
        saving = true;
        const body = find('.builder');
        body.inert = true;
        status.textContent = 'Saving…';
        const ids = used.filter(w => confirmed.has(w.id)).map(w => w.id);
        const topic = question.trim() || (analysis ? 'My text analysis' : 'My essay');
        try {
          await latest.catch(() => {}); // The final save includes all edits even if autosave failed.
          await Learning.saveWriting({ type, text: full, topic, selfRating: 5 }, ids, draftId(exercise));
        } catch {
          status.textContent = 'Could not finish saving';
          body.inert = false;
          saving = false;
          return;
        }
        root.innerHTML = `<section class="builder-done card">
          <h2>${analysis ? 'Analysis' : 'Essay'} saved</h2>
          <p>${wordCount()} · ${ids.length} ${ids.length === 1 ? 'term' : 'terms'} confirmed</p>
          <div class="builder-paper"></div>
          <button type="button" class="btn-primary">${icon('radar',18)} Check in Writing Radar</button>
          <button type="button" class="btn-secondary">Back to Exam prep</button>
        </section>`;
        find('.builder-paper').textContent = full;
        find('.btn-primary').onclick = () => RadarUI.openWriting(full);
        find('.btn-secondary').onclick = () => ExamUI.open();
        root.scrollIntoView({ block: 'start' });
      };
    };
    showStep();
  }
};

