// Each pair follows one course unit. The prompts and models work offline.
// "detail" looks for a possible concrete detail, never a correct answer.
const ChallengeUI = {
  tasks: [
    [
      {
        plain: 'Friends make you do things you do not want to do.',
        focus: 'Show how the wish to belong can influence one specific choice.',
        targets: ['to prompt', 'reluctant'],
        detail: /\b(join|hide|clothes|wear|course|club|pretend|laugh|drink|post|opinion|silence|silent|speak|deny|stop|agree)\b/i,
        hint: 'What might a teenager agree to, hide or give up to fit in?',
        model: 'The desire to belong may prompt a reluctant teenager to join in when classmates mock a friend.',
        why: '“May” leaves room for different responses. “Prompt” links the motive to an observable action.'
      },
      {
        plain: 'What families expect from girls and boys can be bad.',
        focus: 'Explain how a particular expectation could restrict someone’s choices.',
        targets: ['to reinforce', 'to hinder'],
        detail: /\b(career|engineer\w*|nurs\w*|sport\w*|care\w*|study|university|work|ambition\w*|profession\w*|football|danc\w*)\b/i,
        hint: 'Name a subject, job or activity a teenager might rule out.',
        model: 'When parents describe nursing as a career for women, they may reinforce stereotypes that hinder boys from entering the profession.',
        why: 'The opening clause gives a concrete example. The main clause traces its possible effect.'
      }
    ],
    [
      {
        plain: 'You can feel Scottish and British at the same time.',
        focus: 'Turn this observation into a reply to the claim that people must choose.',
        targets: ['incompatible', 'false dilemma'],
        detail: /\b(choose|choice|either|both|only|between|simultaneously|exclusive|dilemma)\b/i,
        hint: 'Make the supposed choice explicit. Must one identity exclude the other?',
        model: 'Asking people to choose between being Scottish and British creates a false dilemma because the two identities need not be incompatible.',
        why: 'The sentence names the flaw in the argument and uses “because” to explain the objection.'
      },
      {
        plain: 'Giving parts of the UK more power can be good for schools.',
        focus: 'Identify who can make decisions and give a possible benefit for pupils.',
        targets: ['to enable', 'to adapt to'],
        detail: /\b(language|welsh|local|curricul\w*|lesson\w*|class\w*|bilingual|gaelic|regional)\b/i,
        hint: 'Consider how education policy in Wales could meet local language needs.',
        model: 'Devolution can enable schools in Wales to adapt to local needs by offering more lessons in Welsh.',
        why: '“By offering” gives a practical mechanism. “Can” signals a possibility rather than a guaranteed outcome.'
      }
    ],
    [
      {
        plain: 'A fake video can make people believe the wrong things.',
        focus: 'Describe a misleading clip and one way a viewer could check it.',
        targets: ['misleading', 'to cross-check'],
        detail: /\b(check\w*|source\w*|original|compare|full|recording\w*|report\w*|confirm\w*|verif\w*)\b/i,
        hint: 'Which independent source could confirm what the speaker actually said?',
        model: 'Before sharing a potentially misleading clip of a speech, viewers should cross-check the quotation against a full recording.',
        why: '“Potentially” avoids assuming the clip is fake. The main clause names a practical check.'
      },
      {
        plain: 'Ads on social media are hard to spot.',
        focus: 'Explain why a particular kind of post can blur the line between advice and advertising.',
        targets: ['to distinguish between', 'explicit'],
        detail: /\b(sponsor\w*|paid|label\w*|influencer\w*|brand\w*|product\w*|disclos\w*|promot\w*)\b/i,
        hint: 'What clue tells a follower that a recommendation has been paid for?',
        model: 'Without an explicit sponsorship label, followers may struggle to distinguish between personal advice and paid promotion.',
        why: 'The opening phrase gives a condition. The two parallel noun phrases make the contrast easy to follow.'
      }
    ],
    [
      {
        plain: 'In America, working hard is sometimes not enough.',
        focus: 'Name a barrier that can affect access to higher education despite hard work.',
        targets: ['to compensate for', 'prohibitive'],
        detail: /\b(tuition|fee\w*|loan\w*|scholarship\w*|school\w*|cost\w*|income|money|debt|rent)\b/i,
        hint: 'Identify a cost or a missing resource that could limit a student’s options.',
        model: 'For some American students, even excellent grades cannot compensate for the prohibitive cost of tuition.',
        why: '“For some” limits the claim. Naming tuition explains why achievement may fail to secure access.'
      },
      {
        plain: 'People say everyone in the US has the same chance to succeed.',
        focus: 'Question that claim by comparing two starting points.',
        targets: ['assumption', 'to cast doubt on'],
        detail: /\b(access|difference\w*|unequal|wealth\w*|poor\w*|income\w*|neighbourhood\w*|neighborhood\w*|resource\w*|funding|whereas|gap\w*)\b/i,
        hint: 'Compare access to a resource such as tutoring or careers advice.',
        model: 'Differences in access to private tutoring cast doubt on the assumption that all US pupils have an equal chance of success.',
        why: 'The subject names a source of inequality. The rest of the sentence identifies the claim it challenges.'
      }
    ],
    [
      {
        plain: 'Free tickets are good, but some people still cannot go to the theatre.',
        focus: 'Acknowledge the benefit and identify a barrier that remains.',
        targets: ['accessible', 'to benefit from'],
        detail: /\b(transport|bus\w*|train\w*|travel\w*|distance|childcare|shift\w*|wheelchair\w*|stairs|caption\w*)\b/i,
        hint: 'Imagine getting to a late performance without a car or finding childcare.',
        model: 'Although free tickets make theatre more affordable, few rural audiences can benefit from them unless the venue is accessible by public transport.',
        why: '“Although” introduces the concession. “Unless” points to a practical condition for wider access.'
      },
      {
        plain: 'A small art project can be worth the money.',
        focus: 'Justify funding a project by giving a benefit that ticket sales cannot measure.',
        targets: ['to justify', 'to preserve'],
        detail: /\b(history|song\w*|stor\w*|memory|memories|language\w*|record\w*|tradition\w*|skill\w*|confidence|heritage|community)\b/i,
        hint: 'What would a local audience lose if the project disappeared?',
        model: 'A small grant may be easy to justify if it helps a village archive preserve recordings of traditional songs.',
        why: 'A specific local project gives the reader a way to judge the value of the grant.'
      }
    ],
    [
      {
        plain: 'Cheap clothes are good for us but bad for others.',
        focus: 'Identify two groups and explain a possible conflict between their interests.',
        targets: ['to benefit from', 'at the expense of'],
        detail: /\b(wage\w*|worker\w*|garment\w*|factor\w*|supplier\w*|producer\w*|pay|labour|labor|seamstress\w*)\b/i,
        hint: 'Whose pay or working conditions might be affected by low prices?',
        model: 'Consumers may benefit from cheaper clothes at the expense of garment workers if suppliers respond by cutting wages.',
        why: '“If” specifies when the trade-off might occur. The sentence avoids treating all cheap clothing as evidence of abuse.'
      },
      {
        plain: 'Buying fair trade coffee helps, but buyers cannot fix everything.',
        focus: 'Acknowledge a consumer choice and name a responsibility that lies elsewhere.',
        targets: ['to contribute to', 'to address'],
        detail: /\b(government\w*|law\w*|rule\w*|regulat\w*|compan\w*|contract\w*|employer\w*|supplier\w*|retailer\w*|polic\w*)\b/i,
        hint: 'Name an institution or business that could change the terms of trade.',
        model: 'Buying fair trade coffee can contribute to steadier incomes, but retailers must also address unfair terms in supply contracts.',
        why: 'The two clauses assign distinct roles to shoppers and retailers. The verbs make the difference in responsibility clear.'
      }
    ],
    [
      {
        plain: 'Some people want to keep the murals in Belfast and others do not.',
        focus: 'Present two reasons why neighbours might view the same mural differently.',
        targets: ['to preserve', 'to reinforce'],
        detail: /\b(memory|memories|histor\w*|division\w*|conflict\w*|identity|fear|tension\w*|belong\w*|past|heritage)\b/i,
        hint: 'Consider the mural as a record of the past and as a message to passers-by today.',
        model: 'While some Belfast residents hope to preserve a record of local history, others fear the same mural could reinforce old divisions.',
        why: 'The parallel viewpoints explain the disagreement without assuming that either group speaks for the whole city.'
      },
      {
        plain: 'The Irish border matters to people in their everyday lives.',
        focus: 'Illustrate the impact with one routine journey and a possible disruption.',
        targets: ['dependent on', 'to hinder'],
        detail: /\b(school\w*|work\w*|commut\w*|bus\w*|trip\w*|travel\w*|famil\w*|visit\w*|deliver\w*|appointment\w*)\b/i,
        hint: 'Who crosses the border regularly, and what might a delay mean for them?',
        model: 'For families dependent on a cross-border bus to school, lengthy checks could hinder children’s access to education.',
        why: 'The opening phrase narrows the claim to one group. “Could” marks the disruption as hypothetical.'
      }
    ],
    [
      {
        plain: 'A film can show that Lagos is more than one thing.',
        focus: 'Pitch two contrasting viewpoints that challenge a stereotype of Lagos.',
        targets: ['to challenge', 'one-sided'],
        detail: /\b(director\w*|artist\w*|actor\w*|driver\w*|student\w*|worker\w*|trader\w*|entrepreneur\w*|engineer\w*|neighbou?rhood\w*|singer\w*|market\w*)\b/i,
        hint: 'Give two characters different jobs, ambitions or daily routines.',
        model: 'By following a market trader and a software engineer on the same street, the film could challenge a one-sided image of Lagos.',
        why: 'Two occupations and a shared location turn an abstract idea into a scene a director could film.'
      },
      {
        plain: 'People argue about giving art back to Nigeria.',
        focus: 'State one reason for returning an object and acknowledge an objection.',
        targets: ['objection', 'to justify'],
        detail: /\b(ownership|owner\w*|looted|theft|stolen|taken|consent|access|care|museum\w*|heritage|force)\b/i,
        hint: 'Consider how the object was acquired and who should have access to it.',
        model: 'Although some museums raise the objection that fewer visitors would see the sculpture, its removal by force may justify its return to Nigeria.',
        why: 'A concessive clause acknowledges a concern before the main clause identifies a reason for return.'
      }
    ],
    [
      {
        plain: 'Electric cars are good for the environment.',
        focus: 'Specify one potential benefit and a condition that affects its size.',
        targets: ['to hinge on', 'the extent to which'],
        detail: /\b(power\w*|electricity|grid|wind|coal|solar|renewable\w*|batter\w*|manufactur\w*|charg\w*)\b/i,
        hint: 'How is the electricity produced, or how are the batteries made?',
        model: 'The extent to which electric cars reduce emissions may hinge on how the electricity used to charge them is generated.',
        why: '“The extent to which” makes the size of the benefit the question. The sentence then names a factor that affects it.'
      },
      {
        plain: 'Students who use AI get better marks, so AI must help.',
        focus: 'Question the causal claim and suggest a different explanation.',
        targets: ['correlation', 'causal link'],
        detail: /\b(access|prior|already|support|motivat\w*|time|resource\w*|tutor\w*|income|ability|skill\w*|experience)\b/i,
        hint: 'What other factor could explain both the use of AI and higher marks?',
        model: 'A correlation between AI use and higher marks need not imply a causal link, since motivated students may be more likely to try new tools.',
        why: 'The sentence separates a pattern from a cause and offers motivation as a possible alternative explanation.'
      }
    ],
    [
      {
        plain: 'Making Shakespeare sound modern is good but you lose something.',
        focus: 'Balance a benefit for the audience against a specific artistic loss.',
        targets: ['accessible', 'at the expense of'],
        detail: /\b(rhythm|rhyme\w*|pun\w*|wordplay|sound\w*|image\w*|beat\w*|meaning\w*|ambiguity|metaphor\w*|music\w*)\b/i,
        hint: 'Which feature of the verse might be hardest to carry over into everyday speech?',
        model: 'Updating Shakespeare’s vocabulary can make a scene more accessible to new audiences at the expense of the original rhythm.',
        why: 'The audience is named and the cost is audible. A director could test the claim by performing both versions.'
      },
      {
        plain: 'A voice message would change the way a soliloquy feels.',
        focus: 'Explain how one feature of a recording would affect the listener.',
        targets: ['to enhance', 'to retain'],
        detail: /\b(pause\w*|breath\w*|whisper\w*|voice|tone|silence|hesitat\w*|echo\w*|sound\w*|listener\w*|replay\w*)\b/i,
        hint: 'Imagine hearing a breath, a whisper or a long pause through headphones.',
        model: 'A whispered voice message could retain the hesitation in Hamlet’s soliloquy and enhance the listener’s sense of intimacy.',
        why: '“Whispered” identifies a performance choice. The two verbs distinguish what stays the same from what becomes stronger.'
      }
    ]
  ],

  // These are prompts for self-editing. A matching word cannot establish meaning or accuracy.
  feedback(task, text, matches) {
    const grammar = [];
    if (!/^[“‘"'(]*\p{Lu}/u.test(text)) grammar.push('Start with a capital letter.');
    if (!/[.!?]["'’”)\]]*$/.test(text)) grammar.push('Add final punctuation.');
    if (/\b(people|children|they|we|you)\s+(is|was|has|does)\b/i.test(text))
      grammar.push('Check subject–verb agreement. A plural subject normally takes “are”, “were”, “have” or “do”.');
    if (/\b(can|could|may|might|should|must|would)\s+(to\s+\w+|is|are|has|does|helps|makes|leads|causes|improves|changes)\b/i.test(text))
      grammar.push('Use the base form after a modal verb, as in “could help”.');
    if (/^although\b[^.!?]+,\s*but\b/i.test(text))
      grammar.push('When the opening clause begins with “although”, drop “but” from the main clause.');
    if (/\b(\p{L}+)\s+\1\b/iu.test(text)) grammar.push('Check whether a repeated word is intentional.');
    const vague = text.match(/\b(good|bad|things?|stuff|nice|something|somehow|a lot|lots of|really|very)\b/i);
    const informal = text.match(/\b(gonna|wanna|kinda|sort of|pretty much|kids|guys|super|awesome|you know|cool|loads of)\b/i);
    const absolute = text.match(/\b(everyone|always|never|obviously|definitely|no one|proves|undoubtedly)\b/i);
    return [
      ['Grammar', grammar.join(' ') || 'Read the sentence aloud. Does each clause have a clear subject and a matching verb?'],
      ['Precision', vague ? `Replace “${vague[0]}” with a more exact expression. ${task.hint}`
        : task.detail.test(text) ? 'Check that your example supports the claim and preserves the original idea.' : task.hint],
      ['Vocabulary', matches.length ? `You used ${matches.map(w => '“' + w.term + '”').join(' and ')}. Compare the meaning and word order with the model.`
        : `Try “${task.targets[0]}” if it fits your meaning. A different precise expression works too.`],
      ['Register', informal ? `“${informal[0]}” sounds conversational. Try a more formal alternative for an essay.`
        : absolute ? `Can you justify “${absolute[0]}”? Consider a narrower claim if your evidence is limited.`
        : 'Would a reader know whose view this is? Mark possibilities with “may” or “could” when appropriate.']
    ];
  },

  async _reviewWithAI(slot, task, text, topic) {
    const provider = AI.provider().label;
    slot.classList.remove('hidden');
    slot.innerHTML = `<div class="upgrade-label"><span class="ai-spinner"></span> Getting feedback from ${provider}…</div>`;
    slot.focus({ preventScroll: true });
    slot.scrollIntoView({ block: 'start' });
    let result;
    try {
      result = await AI.evaluateUpgrade(task, text, topic);
    } catch {
      result = null;
    }
    // Discard edits and abandoned drafts. A rated attempt can finish in the background.
    if (!slot.isConnected) return NotebookUI.finishSavedReview(slot, text, result?.mistakes);
    if (!result?.comment?.trim()) {
      slot.innerHTML = `<h2>AI feedback unavailable</h2><p class="upgrade-warning"></p>
        <p>You can still use the offline suggestions and save your sentence.</p>`;
      slot.querySelector('.upgrade-warning').textContent = result?.error || 'Please try again later.';
      return;
    }
    const verdict = { good: 'Strong rewrite', ok: 'Room to improve', off: 'Revisit the task' }[result.verdict];
    slot.innerHTML = `
      <div class="upgrade-label">${icon('sparkles', 17)} AI feedback · ${provider}</div>
      <h2>${verdict}</h2>
      <p class="upgrade-comment"></p>
      <p class="upgrade-register"></p>
      ${result.betterVersion ? `<div class="upgrade-example">
        <span class="upgrade-label">Suggested revision</span><blockquote></blockquote>
      </div>` : ''}`;
    slot.querySelector('.upgrade-comment').textContent = result.comment;
    if (result.registerFit) slot.querySelector('.upgrade-register').textContent = 'Register · ' + result.registerFit;
    if (result.betterVersion) slot.querySelector('blockquote').textContent = result.betterVersion;
    await NotebookUI.showAiCorrection(slot, text, result.mistakes);
    return true;
  },

  async render(root, unit) {
    const [words, writings] = await Promise.all([DB.getAll('words'), DB.getAll('writings')]);
    const bank = new Map(words.filter(w => !w.custom).map(w => [w.term, w]));
    const submitted = new Set(writings.filter(w => w.type === 'challenge').map(w => w.topic));
    const drafts = new Map();
    const topic = (i, j) => COURSE[i].title + ' · Sentence ' + (j + 1);
    const firstNew = i => this.tasks[i].findIndex((_, j) => !submitted.has(topic(i, j)));
    const initial = COURSE[unit] ? Number(unit) : Math.max(0, COURSE.findIndex((_, i) => firstNew(i) >= 0));

    const show = (i, j = Math.max(0, firstNew(i))) => {
      const tasks = this.tasks[i];
      const task = tasks[j];
      const title = topic(i, j);
      const targets = task.targets.map(term => bank.get(term)).filter(Boolean);
      root.innerHTML = `
        <section class="upgrade">
          <div class="upgrade-bar">
            <select aria-label="Chapter">${COURSE.map((c, k) =>
              `<option value="${k}" ${k === i ? 'selected' : ''}>${k + 1}. ${c.title}</option>`).join('')}</select>
            <div class="upgrade-tabs" role="group" aria-label="Sentence">
              ${tasks.map((_, k) => `<button type="button" data-task="${k}" aria-label="Sentence ${k + 1}${submitted.has(topic(i,k)) ? ', saved' : ''}" aria-pressed="${j === k}">${k + 1}${submitted.has(topic(i,k)) ? icon('check',14) : ''}</button>`).join('')}
            </div>
          </div>
          <div class="card upgrade-task">
            <div class="upgrade-source">
              <span class="upgrade-label">${icon('pen',16)} Sentence ${j + 1} of ${tasks.length}</span>
              <blockquote>${task.plain}</blockquote>
              <p>${task.focus}</p>
            </div>
            <div class="upgrade-editor">
              <div class="upgrade-bank">
                <span>Try</span>
                ${targets.map((w, k) => `<button type="button" data-hint="${k}" aria-expanded="false">${w.term} ${icon('chevron-down',14)}</button>`).join('')}
              </div>
              <p class="upgrade-meaning hidden"></p>
              <form>
                <div class="upgrade-row"><label for="upgrade-input">Your rewrite</label><small></small></div>
                <textarea id="upgrade-input" lang="en" rows="4" maxlength="600" placeholder="Rewrite the idea in one sentence…" required></textarea>
                <div class="upgrade-actions">
                  <button class="btn-primary" type="submit">${icon('eye',18)} Review offline</button>
                  <button class="btn-secondary" type="button" data-upgrade-ai>${icon('sparkles',18)} <span></span></button>
                  <p class="upgrade-info"></p>
                </div>
              </form>
            </div>
          </div>
          <div class="upgrade-review hidden"></div>
        </section>`;
      const get = selector => root.querySelector(selector);
      const nav = get('.upgrade-bar');
      const select = get('select');
      const input = get('textarea');
      const submit = get('[type="submit"]');
      const actions = get('.upgrade-actions');
      const aiButton = get('[data-upgrade-ai]');
      const info = get('.upgrade-info');
      const review = get('.upgrade-review');
      const aiReady = () => typeof AI !== 'undefined' && AI.isEnabled();
      const updateAiButton = () => {
        const enabled = aiReady();
        aiButton.disabled = enabled && submit.disabled;
        aiButton.querySelector('span').textContent = enabled ? 'Get AI feedback' : 'Set up AI';
        info.textContent = enabled
          ? `AI sends your sentence and task to ${AI.provider().label}. Charges may apply.`
          : 'Connect Gemini or Claude in Settings. You can return to this draft.';
      };
      updateAiButton();
      const edit = () => {
        drafts.set(title, input.value);
        const count = (input.value.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) || []).length;
        get('small').textContent = count + (count === 1 ? ' word' : ' words');
        submit.disabled = !/\p{L}/u.test(input.value);
        if (submit.classList.contains('hidden')) updateAiButton();
        aiButton.disabled = aiReady() && submit.disabled;
        actions.classList.remove('hidden');
        submit.classList.remove('hidden');
        review.classList.add('hidden');
        review.replaceChildren();
      };
      input.oninput = edit;
      input.value = drafts.get(title) || '';
      edit();
      select.onchange = () => show(Number(select.value));
      nav.querySelectorAll('[data-task]').forEach(button => {
        button.onclick = () => { if (+button.dataset.task !== j) show(i, +button.dataset.task); };
      });
      const hints = root.querySelectorAll('[data-hint]');
      hints.forEach(button => {
        button.onclick = () => {
          const open = button.getAttribute('aria-expanded') === 'false';
          hints.forEach(b => b.setAttribute('aria-expanded', String(open && b === button)));
          const meaning = get('.upgrade-meaning');
          meaning.classList.toggle('hidden', !open);
          meaning.textContent = targets[button.dataset.hint].definition;
        };
      });

      const reviewSentence = () => {
        const text = input.value.trim();
        const matches = targets.filter(w => WriteCheck.check(text, w).present);
        const copied = WriteCheck._similarity(text, task.plain) > .85 || WriteCheck._similarity(text, task.model) > .85;
        const feedback = this.feedback(task, text, matches);
        submit.classList.add('hidden');
        review.classList.remove('hidden');
        review.innerHTML = `
          <section class="card upgrade-ai hidden" role="status" tabindex="-1"></section>
          <section class="card upgrade-notes">
            <div class="upgrade-row"><h2 tabindex="-1">Editing suggestions</h2>
            <button type="button" class="btn-text" data-retry>${icon('repeat',15)} Revise</button></div>
            <p>These offline checks offer pointers. Judge your meaning and grammar yourself.</p>
            ${copied ? '<p class="upgrade-warning">Your wording is very close to the original or model. Rewrite it in your own words before saving.</p>' : ''}
            <dl>${feedback.map(([name, note]) => `<div><dt>${name}</dt><dd>${note}</dd></div>`).join('')}</dl>
            <div class="upgrade-example">
              <span class="upgrade-label">${icon('eye',17)} One possible rewrite</span>
              <blockquote>${task.model}</blockquote><p>${task.why}</p>
            </div>
          </section>
          <section class="card upgrade-save" aria-live="polite">
            ${copied ? '<button type="button" class="btn-secondary" data-retry>Try again</button>' : `
              ${matches.length ? `<fieldset><legend>Count words you used correctly</legend>
                ${matches.map((w, k) => `<label><input type="checkbox" value="${k}"> ${w.term}</label>`).join('')}
              </fieldset>` : ''}
              <h2>How did it go?</h2>
              <p>Choose your rating to save this version to My writing.</p>
              <div class="upgrade-ratings">
                <button type="button" data-rating="1">Difficult</button>
                <button type="button" data-rating="3">Manageable</button>
                <button type="button" data-rating="5">Confident</button>
              </div>
              <div class="upgrade-warning" role="alert"></div>`}
          </section>`;
        review.querySelectorAll('[data-retry]').forEach(b => {
          b.onclick = () => { edit(); input.focus(); input.scrollIntoView({ block: 'center' }); };
        });
        const save = get('.upgrade-save');
        save.querySelectorAll('[data-rating]').forEach(button => {
          button.onclick = async () => {
            const ids = Array.from(save.querySelectorAll(':checked'), el => matches[el.value].id);
            const controls = root.querySelectorAll('button,select,input,textarea');
            controls.forEach(el => { el.disabled = true; });
            try {
              const writingId = await Learning.saveWriting({ type: 'challenge', text, topic: title, selfRating: +button.dataset.rating }, ids);
              review.querySelector('.upgrade-ai').dataset.writingId = writingId;
            } catch {
              save.querySelector('[role=alert]').textContent = 'Could not save your sentence. Please try again.';
              return;
            } finally {
              controls.forEach(el => { el.disabled = false; });
            }
            submitted.add(title);
            drafts.delete(title);
            input.readOnly = true;
            actions.classList.add('hidden');
            review.querySelector('[data-retry]').remove();
            nav.querySelector('[aria-pressed=true]').innerHTML = (j + 1) + icon('check',14);
            save.innerHTML = `<p class="upgrade-done">${icon('check',18)} Saved to My writing</p>
              <button type="button" class="btn-primary">Next challenge ${icon('arrow-right',18)}</button>`;
            save.querySelector('button').onclick = () => {
              if (j + 1 < tasks.length) show(i, j + 1);
              else show((i + 1) % COURSE.length);
              get('.upgrade').scrollIntoView({ block: 'start' });
            };
            save.querySelector('button').focus();
          };
        });
      };
      get('form').onsubmit = event => {
        event.preventDefault();
        if (submit.disabled || submit.classList.contains('hidden')) return;
        reviewSentence();
        review.querySelector('h2').focus({ preventScroll: true });
        actions.scrollIntoView({ block: 'start' });
      };
      aiButton.onclick = async () => {
        if (actions.classList.contains('hidden') || input.readOnly) return;
        if (!aiReady()) {
          return SettingsUI.openAiSetup(() => {
            // Reveal the original exercise, keeping the draft and any local review.
            App.reveal('exam');
            updateAiButton();
            actions.scrollIntoView({ block: 'center' });
            (aiButton.disabled ? input : aiButton).focus({ preventScroll: true });
          });
        }
        if (submit.disabled) return;
        if (review.classList.contains('hidden')) reviewSentence();
        const slot = get('.upgrade-ai');
        actions.classList.add('hidden');
        const success = await this._reviewWithAI(slot, task, input.value.trim(), COURSE[i].title);
        if (!success && slot.isConnected && !input.readOnly) {
          actions.classList.remove('hidden');
          aiButton.querySelector('span').textContent = 'Retry AI feedback';
          actions.scrollIntoView({ block: 'start' });
        }
      };
    };
    show(initial);
  }
};
