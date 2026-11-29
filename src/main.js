const app = require('./app');
const { dataDirectory } = require('./characterStore');

const port = process.env.PORT || 3000;

console.log('Le stockage aura lieu ici :', dataDirectory);

app.listen(port, () => {
  console.log(`js-webserver listening on http://localhost:${port}`);
});
