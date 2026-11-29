const express = require('express');
const morgan = require('morgan');
const multer = require('multer');
const methodOverride = require('method-override');
const path = require('node:path');
const httpError = require('./httpError');
const charactersRouter = require('./routes/characters');
const { readCharacters, readPicture } = require('./characterStore');
const { imageType } = require('./picture');
const { textFields, arrayFields, percentageFields, labels, isDeity, score, pictureUrl } = require('./character');

const teamName = process.env.TEAM_NAME || 'BLOOD MINERS';

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
Object.assign(app.locals, { teamName, textFields, arrayFields, percentageFields, labels, isDeity, pictureUrl });

app.use(morgan('dev'));
app.use(express.urlencoded({ extended: false }));

// Only the forms with a picture are sent as multipart/form-data, because a
// urlencoded form can not carry a file. multer ignores the other requests.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
app.use('/characters', upload.single('picture'));

// Method override to be able to use PUT/PATCH/DELETE in HTML forms
// Example: <input type="hidden" name="_method" value="put">
// This middleware must be set after the body parsers (urlencoded and multer).
app.use(methodOverride((request) => {
  if (request.body && typeof request.body === 'object' && '_method' in request.body) {
    const method = request.body._method;
    delete request.body._method;
    return method;
  }
}));

app.use('/assets', express.static(path.join(__dirname, '..', 'public')));

app.get(['/', '/characters'], async (request, response) => {
  response.render('index', { characters: await readCharacters() });
});

app.get('/info', (request, response) => {
  response.render('info', { name: 'js-webserver', version: '1.0.0' });
});

app.post('/check_rules', async (request, response) => {
  const characters = await readCharacters();
  const sum = score(characters);
  response.render('rules', { count: characters.length, sum, valid: characters.length === 20 && sum === 4800 });
});

app.post('/fight', async (request, response) => {
  const opponentUrl = String(request.body?.opponent_server_base_url ?? '').trim().replace(/\/$/, '');
  if (!/^https?:\/\//i.test(opponentUrl) || !URL.canParse(opponentUrl)) {
    throw httpError(400, "L'adresse du serveur adverse doit être une URL http(s)");
  }

  const localCharacters = await readCharacters();
  let opponentCharacters;
  let opponentInfo = {};
  try {
    // The opponent is another team's js-apiserver, which answers in JSON.
    const options = { signal: AbortSignal.timeout(5000) };
    const [charactersResponse, infoResponse] = await Promise.all([
      fetch(`${opponentUrl}/characters`, options),
      fetch(`${opponentUrl}/info`, options).catch(() => null),
    ]);
    if (!charactersResponse.ok) throw new Error(`Opponent server returned ${charactersResponse.status}`);
    opponentCharacters = await charactersResponse.json();
    if (!Array.isArray(opponentCharacters)) throw new Error('Opponent characters are not a list');
    if (infoResponse?.ok) opponentInfo = await infoResponse.json().catch(() => ({}));
  } catch (error) {
    console.error(error);
    throw httpError(502, 'Impossible de contacter le serveur adverse');
  }

  const localScore = score(localCharacters);
  const opponentScore = score(opponentCharacters);
  const opponentTeam = opponentInfo?.team || 'Adversaire';
  let winner = null;
  if (localScore > opponentScore) winner = teamName;
  if (localScore < opponentScore) winner = opponentTeam;
  response.render('fight', { localScore, opponentScore, opponentTeam, winner });
});

app.use('/characters', charactersRouter);

app.get('/pictures/:picture_id', async (request, response) => {
  const picture = await readPicture(request.params.picture_id);
  if (!picture) throw httpError(404, 'Image introuvable');
  response.type(imageType(picture) || 'application/octet-stream').send(picture);
});

app.use((request, response) => {
  response.status(404).render('error', { status: 404, message: 'Page introuvable' });
});

app.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  if (error instanceof multer.MulterError) {
    error = error.code === 'LIMIT_FILE_SIZE'
      ? httpError(413, 'La photo ne doit pas dépasser 10 Mo')
      : httpError(400, 'Formulaire invalide');
  }
  const status = error.status >= 400 && error.status < 600 ? error.status : 500;
  if (status === 500) console.error(error);
  const message = error.expose ? error.message : 'Erreur serveur';
  response.status(status).render('error', { status, message });
});

module.exports = app;
