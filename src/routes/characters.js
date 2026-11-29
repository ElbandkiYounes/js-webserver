const express = require('express');
const { randomUUID } = require('node:crypto');
const httpError = require('../httpError');
const { readCharacters, updateCharacters, savePicture, deletePicture } = require('../characterStore');
const { arrayFields, parseForm, validateCharacter } = require('../character');
const { imageType } = require('../picture');

const router = express.Router();

// Express 5 forwards the errors of async handlers to the error middleware.

function findIndex(characters, id) {
  const index = characters.findIndex((character) => character.id === id);
  if (index === -1) throw httpError(404, 'Personnage introuvable');
  return index;
}

async function findCharacter(id) {
  const characters = await readCharacters();
  return characters[findIndex(characters, id)];
}

function assertValid(character, others) {
  const message = validateCharacter(character);
  if (message) throw httpError(400, message);
  if (others.some(({ sub }) => sub === character.sub)) throw httpError(409, 'Cet identifiant existe déjà');
}

// Must be called once everything else is valid, so that no useless file is saved.
async function setPicture(character, file) {
  if (!file) return;
  if (!imageType(file.buffer)) throw httpError(400, 'La photo doit être une image PNG, JPEG, GIF, WebP ou AVIF');
  character.picture_id = await savePicture(file.buffer);
  delete character.picture;
}

// Shows the form again, with what the user typed, when the input is refused.
function showFormAgain(error, response, character, id) {
  if (error.status !== 400 && error.status !== 409) throw error;
  response.status(error.status).render('characters/form', { character, id, error: error.message });
}

router.get('/new', (request, response) => {
  response.render('characters/form', { character: {}, id: null, error: null });
});

router.post('/', async (request, response) => {
  const form = parseForm(request.body);
  try {
    const created = await updateCharacters(async (characters) => {
      const empty = Object.fromEntries(arrayFields.map((field) => [field, []]));
      const character = { id: randomUUID(), ...empty, ...form, updated_at: new Date().toISOString() };
      assertValid(character, characters);
      await setPicture(character, request.file);
      characters.push(character);
      return character;
    });
    response.redirect(303, `/characters/${created.id}`);
  } catch (error) {
    showFormAgain(error, response, form, null);
  }
});

router.get('/:character_id', async (request, response) => {
  const character = await findCharacter(request.params.character_id);
  response.render('characters/show', { character, error: null });
});

router.get('/:character_id/edit', async (request, response) => {
  const character = await findCharacter(request.params.character_id);
  response.render('characters/form', { character, id: character.id, error: null });
});

async function saveChanges(id, file, buildCharacter) {
  const replacedPictureId = await updateCharacters(async (characters) => {
    const index = findIndex(characters, id);
    const previousPictureId = characters[index].picture_id;
    const updated = { ...buildCharacter(characters[index]), id, updated_at: new Date().toISOString() };
    assertValid(updated, characters.filter((character, position) => position !== index));
    await setPicture(updated, file);
    characters[index] = updated;
    return updated.picture_id === previousPictureId ? null : previousPictureId;
  });
  if (replacedPictureId) await deletePicture(replacedPictureId);
}

// PUT replaces every field. The picture is kept when no new one is sent.
router.put('/:character_id', async (request, response) => {
  const id = request.params.character_id;
  const form = parseForm(request.body);
  try {
    await saveChanges(id, request.file, ({ picture_id, picture }) => ({
      ...Object.fromEntries(arrayFields.map((field) => [field, []])),
      ...form,
      ...(picture_id ? { picture_id } : {}),
      ...(picture ? { picture } : {}),
    }));
    response.redirect(303, `/characters/${encodeURIComponent(id)}`);
  } catch (error) {
    showFormAgain(error, response, form, id);
  }
});

// PATCH only changes the fields which were sent.
router.patch('/:character_id', async (request, response) => {
  const id = request.params.character_id;
  const changes = parseForm(request.body);
  try {
    await saveChanges(id, request.file, (character) => ({ ...character, ...changes }));
    response.redirect(303, `/characters/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error.status !== 400 && error.status !== 409) throw error;
    const character = await findCharacter(id);
    response.status(error.status).render('characters/show', {
      character: { ...character, ...changes },
      error: error.message,
    });
  }
});

router.delete('/:character_id', async (request, response) => {
  const deleted = await updateCharacters((characters) => {
    const index = findIndex(characters, request.params.character_id);
    return characters.splice(index, 1)[0];
  });
  if (deleted.picture_id) await deletePicture(deleted.picture_id);
  response.redirect(303, '/');
});

module.exports = router;
