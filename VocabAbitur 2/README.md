# VocabAbitur

An English vocabulary trainer for Abitur preparation. It includes 2,000 words and phrases across 12 categories. Ten chapter collections follow the topics in class. The interface and exercises are in English. German hints and translation questions are optional and off by default.

## Run locally

From the VocabAbitur directory, run

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [the app on this computer](http://127.0.0.1:8765/). This address is only reachable on the computer running the server. Use the same browser and address to see the same saved progress. The server can be stopped with Ctrl+C.

The app is static HTML, CSS and JavaScript. No build step, package installation or sign-in is required. The service worker needs localhost or HTTPS. Opening the HTML file directly does not install it for offline use.

## Study

- **Today** shows your next daily session, weekly activity and a word of the day. The default goal is 10 new words. Select the pencil to choose 5, 10 or 15. Due reviews are additional. Your first attempt at a new word counts towards the goal across practice modes. A word you mark as already known will return for a later review.
- **Pause** saves the active session on this device. Choose **Resume session** to continue. Only one unfinished session is kept. Starting a different one asks for confirmation. Answers already submitted are recorded even if you end a session early.
- **Practice modes** gives you quick access to the five-question quiz, topic practice, favourites and three writing activities. **View all** includes the original word upgrades, paragraph writing, speaking, speed, deep practice, weak spots and long-term review.
- **Exam prep → Abitur study plan** lets you set an exam date, goal, study days, daily limit and focus chapter. It calculates new words per study day from your remaining target. The last seven days are reserved for revision. A missed day changes the workload for future days. Due reviews stay available every day. The plan measures words started. Your active score measures independent use.
- **Class chapters** covers society, the UK, media, the USA, the arts, globalisation, Ireland, Nigeria, science and the environment, and Shakespeare. Each chapter opens its own word bank, practice set, speaking prompt and writing activities.
- **Sentence upgrade** offers two rewrites per chapter. Compare a sentence with a model, use the local feedback to revise it, tick expressions you used correctly and rate your attempt.
- **Essay builder** and **Text analysis** guide you through four sections with optional sentence starters. Choose a chapter, an original practice extract or your own material. Each draft is saved locally. Review the structure and confirm which words you used correctly. Saved writing appears in **Progress → My writing**. Local checks and examples support self-assessment. They do not award an exam grade.
- **Mistake notebook** tracks missed words and resolves them after two successful answers in a row. You can also save a teacher’s correction, add a note and practise the exact rewrite.
- **Writing workshop** and **Free speech** offer 24 original practice topics. Choose one from the menu, open the planning tip and review the five expressions. Aim for 80–120 words or a one-minute response. Only expressions detected in the paragraph or selected after speaking receive a review. No audio is recorded. You can reopen a saved paragraph in Writing Radar.
- **Library** searches headwords, German hints, definitions, synonyms and word forms. Combine a topic with a status filter, then practise up to ten matches. Open a word to see examples, save it or record where you encountered it.
- **Writing Radar** highlights common words in your English text and suggests alternatives. Check their meaning and grammar in context. The scanner uses a local phrase list. The current Radar draft survives tab changes and is cleared on reload.
- **Progress** counts each word at one level. Recognised follows a correct answer, Recalled an exact typed answer without hints, and Applied a successful use in writing, speech or a mission. A second successful use at least 21 days later earns Mastered. The active score counts Applied and Mastered together. A missed regular review resets the application period. See upcoming reviews, retry due words, review your writing and save the last seven days of vocabulary as Markdown. One missed day per week can be covered automatically.
- **Settings** controls appearance, translations, speech, optional writing tasks and backups. Pronunciation depends on available device voices.

Use Space to flip a flashcard, 1–4 to select an answer, Enter to submit a typed response and Escape to close a dialog. After a missed answer you can review it in context. The session summary offers a focused retry.

## Add a teacher’s vocabulary list

1. Open **Library → Import list**. Name the list or select an existing list in the topic menu first.
2. Choose a UTF-8 CSV, TSV or text file, or paste one entry per line. A new word needs an English definition. You can paste a known term on its own. Use the [example CSV](class-list.csv) as a template. The optional columns support an example sentence and a part of speech.
3. Choose a chapter and category for new words, then select **Preview list**. Check any skipped entries before saving. Entries already present keep their examples, favourites and progress.
4. Save the list. Reuse its name to add more words later. Open **Exam prep → My class lists** or select it in the Library topic menu to practise that group. Removing the list leaves all words in the library.

For a single entry, choose **Library → Add word**. Open it under **My words** to edit or delete it. Changing a headword to a different word starts its review history over.

## Data and backups

The app keeps learning history in IndexedDB under the current site address and browser profile. Refreshing the word bank preserves progress associated with existing word IDs. A different domain, port, browser, device or installation may have a separate database.

Use **Settings → Backups → Export file** before moving the app or clearing browser storage. Use **Restore file** at the new address. Restoring replaces the current learning data after confirmation. The backup includes personal vocabulary, class lists with their word assignments, the study plan, active levels, favourites, settings, saved writing, builder drafts, corrections, notes and missions. It excludes credentials and the unfinished session. Keep the file private.

Practice and Writing Radar work locally. Two optional integrations require a network connection and your own credentials.

- Enabling AI feedback sends the sentence, target word and task information to the selected provider. Usage may incur charges.
- To enable cloud backups, open **Settings → Automatic GitHub backups**. Create a fine-grained personal access token with **Gists** read and write access. Enter it only in the app. A secret Gist is visible to anyone with its link. The file contains your learning data and personal writing.
- **Check connection** checks read access. **Save token** looks for earlier backups. On a new device, choose the backup and revision to restore before continuing. Otherwise the app can create a separate backup. **Back up now** writes a snapshot and reads it back to verify its contents. Check for the confirmation before switching devices.
- With a token saved, automatic uploads follow completed sessions at most once per hour. Edits to personal words and list imports also trigger an upload. After an offline failure the app retries when it reconnects. **Restore from GitHub** opens the available backups and their revisions. Restoration is manual. Use one device at a time to avoid overwriting changes. Removing the token leaves existing online copies intact.

## Hosting and phone installation

Serve the app over HTTPS to use it on a phone. Keep the following files together, preserving their paths.

- `index.html`, `manifest.json`, `sw.js`, `class-list.csv`
- `assets/`, `css/`, `icons/`, `js/`

For an existing deployment, update the files at the same address. Open the page online, then reload after the service worker updates. On iPhone, the Safari share menu offers **Add to Home Screen**. Instructions for an optional daily reminder are in Settings.

## Development

- The app loads scripts in the order specified by `index.html`.
- Vocabulary and exam prompts are in `js/data/`. Keep word IDs stable and increase `VOCABULARY_DATA.version` for word bank updates.
- The scheduler is in `js/sm2.js`, `js/stages.js` and `js/session.js`. Format definitions are in `js/formats.js`.
- When publishing changes, update the asset list and bump `CACHE_NAME` in `sw.js`.
- Asset origin and licensing are documented in [assets/README.md](assets/README.md).

Run the automated checks with a recent version of Node.js.

```sh
node --test tests/*.test.js
```
