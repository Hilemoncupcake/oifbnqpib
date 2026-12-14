const CACHE_NAME = 'vocababitur-v22';
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './css/home.css',
  './css/details.css',
  './css/library.css',
  './css/exercises.css',
  './assets/london.webp',
  './assets/dm-sans.woff2',
  './icons/brand.svg',
  './icons/app-192.png',
  './icons/app-512.png',
  './js/ui/icons.js',
  './js/app.js',
  './js/db.js',
  './js/sm2.js',
  './js/stages.js',
  './js/speech.js',
  './js/answerCheck.js',
  './js/writeCheck.js',
  './js/quiz.js',
  './js/formats.js',
  './js/backup.js',
  './js/ai.js',
  './js/session.js',
  './js/ui/components.js',
  './js/ui/flashcard.js',
  './js/ui/quizQuestion.js',
  './js/ui/dashboard.js',
  './js/ui/today.js',
  './js/ui/library.js',
  './js/ui/radar.js',
  './js/ui/progress.js',
  './js/ui/settings.js',
  './js/data/vocabulary.js',
  './js/data/topics.js',
  './js/data/course.js',
  './js/learning.js',
  './js/personal.js',
  './js/lists.js',
  './js/ui/listImport.js',
  './class-list.csv',
  './js/ui/exam.js',
  './js/ui/challenge.js',
  './js/ui/builder.js',
  './js/ui/notebook.js',
  './css/exam.css',
  './css/challenge.css',
  './css/builder.css',
  './css/notebook.css',
  './assets/study.svg',
  './manifest.json'
];

self.addEventListener('message', event => {
  if (event.data === 'app-version') event.ports[0]?.postMessage(Number(CACHE_NAME.split('-v')[1]));
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // Revalidate the scripts even if the previous release is still in the HTTP cache.
      .then(cache => cache.addAll(ASSETS.map(path => new Request(new URL(path, self.registration.scope), { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith('vocababitur-v') && key !== CACHE_NAME).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(CACHE_NAME).then(async cache => {
    const cached = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    return cached || fetch(req);
  }));
});
