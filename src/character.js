const textFields = ['sub', 'name', 'family_name', 'given_name'];
const arrayFields = ['parent_subs', 'sibling_subs', 'love_subs', 'hate_subs', 'tutelary_deity_subs'];
const percentageFields = ['strength', 'beauty', 'politics', 'vitality'];
const requiredFields = [...textFields, ...percentageFields];

// What the user reads. The forms and the JSON file keep the field names.
const labels = {
  sub: 'Identifiant',
  name: 'Nom affiché',
  family_name: 'Nom de famille',
  given_name: 'Prénom',
  kind: 'Type',
  strength: 'Force',
  beauty: 'Beauté',
  politics: 'Politique',
  vitality: 'Vitalité',
  parent_subs: 'Parents',
  sibling_subs: 'Frères et sœurs',
  love_subs: 'Aime',
  hate_subs: 'Déteste',
  tutelary_deity_subs: 'Divinités protectrices',
  updated_at: 'Mis à jour le',
};

// Keeps only the known fields of a urlencoded body: the id and the picture of
// a character can not be chosen by the browser.
function parseForm(body = {}) {
  const parsed = {};
  const value = (field) => String([body[field]].flat().at(-1)).trim();

  for (const field of textFields) {
    if (body[field] !== undefined) parsed[field] = value(field);
  }
  for (const field of arrayFields) {
    if (body[field] !== undefined) {
      parsed[field] = value(field).split(',').map((sub) => sub.trim()).filter(Boolean);
    }
  }
  for (const field of percentageFields) {
    if (body[field] !== undefined) parsed[field] = value(field) === '' ? '' : Number(value(field));
  }
  if (body.kind !== undefined) parsed.kind = value('kind') === 'deity' ? 'deity' : 'human';
  return parsed;
}

function isDeity(character) {
  // is_deity is the other way to declare a deity in the js-apiserver
  return character.kind === 'deity'
    || (character.kind === undefined && (character.is_deity === true || character.is_deity === 'true'));
}

function validateCharacter(character) {
  for (const field of requiredFields) {
    if (character[field] === undefined || character[field] === null || character[field] === '') {
      return `Le champ « ${labels[field]} » est obligatoire`;
    }
  }
  const maximum = isDeity(character) ? 100 : 60;
  for (const field of percentageFields) {
    const value = character[field];
    if (!Number.isFinite(value) || value < 0 || value > 100) return `Le champ « ${labels[field]} » doit être compris entre 0 et 100`;
    if (value > maximum) return `Le champ « ${labels[field]} » ne peut pas dépasser 60 pour un humain`;
  }
  return null;
}

function score(characters) {
  return characters.reduce((total, character) =>
    total + percentageFields.reduce((sum, field) => sum + (Number(character?.[field]) || 0), 0), 0);
}

function pictureUrl(character) {
  if (character.picture_id) return `/pictures/${encodeURIComponent(character.picture_id)}`;
  return character.picture || '/assets/placeholder.svg';
}

module.exports = {
  textFields,
  labels,
  arrayFields,
  percentageFields,
  parseForm,
  isDeity,
  validateCharacter,
  score,
  pictureUrl,
};
