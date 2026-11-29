import './styles.css';

// Confirmation dialog for the forms with a data-confirm attribute.
const dialog = document.querySelector('#confirm-dialog');
let pendingForm = null;
let confirmedForm = null;

dialog.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
dialog.querySelector('[data-accept]').addEventListener('click', () => {
  dialog.close();
  confirmedForm = pendingForm;
  confirmedForm.requestSubmit();
});
// A click on the dialog itself, not on its content, is a click outside of it.
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

for (const form of document.querySelectorAll('form')) {
  // A required field filled with spaces only is considered empty.
  for (const input of form.querySelectorAll('input[required]')) {
    input.addEventListener('input', () => {
      const blank = input.value !== '' && input.value.trim() === '';
      input.setCustomValidity(blank ? 'Ce champ est obligatoire.' : '');
    });
  }

  // The server refuses the pictures over 10 MB.
  const picture = form.querySelector('input[type="file"]');
  if (picture) {
    picture.addEventListener('change', () => {
      const tooBig = picture.files[0]?.size > 10 * 1024 * 1024;
      picture.setCustomValidity(tooBig ? 'La photo ne doit pas dépasser 10 Mo.' : '');
    });
  }

  // Humans can not go over 60, deities can go up to 100.
  const kind = form.querySelector('select[name="kind"]');
  if (kind) {
    const updateMaximum = () => {
      for (const input of form.querySelectorAll('[data-stat]')) input.max = kind.value === 'deity' ? 100 : 60;
    };
    kind.addEventListener('change', updateMaximum);
    updateMaximum();
  }

  // The submit event is only sent once the required fields are valid.
  form.addEventListener('submit', (event) => {
    if (form.dataset.confirm && form !== confirmedForm) {
      event.preventDefault();
      pendingForm = form;
      dialog.querySelector('h2').textContent = form.dataset.confirm;
      dialog.showModal();
      return;
    }
    // Prevents the form from being submitted several times.
    const button = form.querySelector('button[type="submit"]');
    if (button) {
      button.dataset.label = button.textContent;
      button.disabled = true;
      button.textContent = 'Envoi...';
    }
  });
}

// The browser may restore the page as it was when the user goes back.
window.addEventListener('pageshow', () => {
  confirmedForm = null;
  for (const button of document.querySelectorAll('button[data-label]')) {
    button.disabled = false;
    button.textContent = button.dataset.label;
  }
});
