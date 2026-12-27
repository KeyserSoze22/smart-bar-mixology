// ============================================================================
// READER CHECK (runs inside a copy of the phone app on the build server, never shipped)
// Uses the app the way a person would: answers the age question, opens "Read a menu",
// chooses the sample picture, and saves the first drink. The smoke tests then look for
// that drink, which only exists if the text reader works inside the app.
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
const input = await wait(() => document.querySelector('input[type=file]:not([capture])'));
const picture = await (await fetch('./reader-check.jpg')).blob();
const files = new DataTransfer();
files.items.add(new File([picture], 'menu.jpg', { type: 'image/jpeg' }));
input.files = files.files;
input.dispatchEvent(new Event('change', { bubbles: true }));
(await wait(() => document.querySelector('.results button.button'))).click();
