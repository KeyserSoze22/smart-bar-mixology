// ============================================================================
// READER CHECK (runs inside a copy of the phone app on the build server, never shipped)
// Uses the app the way a person would: answers the age question, opens "Read a menu",
// chooses the sample picture and saves its first drink, then does the same with a PDF and
// its second drink. The smoke tests look for both, and for the title it writes at the end.
// They only exist if the text reader and the PDF reader work inside the app.
// ============================================================================
const wait = async (find) => {
  for (;;) {
    const found = find();
    if (found) return found;
    await new Promise((next) => setTimeout(next, 200));
  }
};
const button = (text) => () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text);

(await wait(button('Yes, show all drinks'))).click();
await wait(() => document.querySelector('nav'));
location.hash = '#/scan';

/** Chooses a file and saves one of the drinks on it. */
const read = async (file, type, drink) => {
  const input = await wait(() => document.querySelector('input[type=file]:not([capture])'));
  const files = new DataTransfer();
  files.items.add(new File([await (await fetch(`./${file}`)).blob()], file, { type }));
  input.files = files.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  const row = await wait(() => [...document.querySelectorAll('.results > li')].find((li) => li.querySelector('h3')?.textContent === drink));
  row.querySelector('button.button').click();
};
await read('reader-check.jpg', 'image/jpeg', 'Smoke Signal');
(await wait(button('Start over'))).click();
await wait(() => !document.querySelector('.results'));
await read('reader-check.pdf', 'application/pdf', 'Garden Party');
document.querySelector('h1').textContent = 'Both menus read';
