const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const dataDirectory = process.env.JS_DATA_DIR_PATH
  ? path.resolve(process.env.JS_DATA_DIR_PATH)
  : path.join(__dirname, '..', 'data');
const dataFile = path.join(dataDirectory, 'characters.json');
const picturesDirectory = path.join(dataDirectory, 'pictures');

// Picture ids become file names: only accept UUIDs so that an id such as
// "../characters.json" can never leave the pictures directory.
const pictureIdPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function readCharacters() {
  try {
    const content = await fs.readFile(dataFile, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

// Write to a temporary file then rename it, so that another process (the
// js-apiserver) never reads a half-written file.
async function writeCharacters(characters) {
  await fs.mkdir(dataDirectory, { recursive: true });
  const temporaryFile = `${dataFile}.${process.pid}.tmp`;
  await fs.writeFile(temporaryFile, `${JSON.stringify(characters, null, 2)}\n`, 'utf8');
  await fs.rename(temporaryFile, dataFile);
}

// Read-modify-write operations of this process run one after the other.
// Nothing is written when mutate() throws.
let queue = Promise.resolve();
function updateCharacters(mutate) {
  const operation = queue.then(async () => {
    const characters = await readCharacters();
    const result = await mutate(characters);
    await writeCharacters(characters);
    return result;
  });
  queue = operation.catch(() => {});
  return operation;
}

async function savePicture(buffer) {
  const pictureId = randomUUID();
  await fs.mkdir(picturesDirectory, { recursive: true });
  await fs.writeFile(path.join(picturesDirectory, pictureId), buffer);
  return pictureId;
}

// Returns null when the picture does not exist.
async function readPicture(pictureId) {
  if (!pictureIdPattern.test(pictureId)) return null;
  try {
    return await fs.readFile(path.join(picturesDirectory, pictureId));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function deletePicture(pictureId) {
  if (!pictureIdPattern.test(pictureId)) return;
  await fs.rm(path.join(picturesDirectory, pictureId), { force: true });
}

module.exports = {
  dataDirectory,
  readCharacters,
  updateCharacters,
  savePicture,
  readPicture,
  deletePicture,
};
