import './commands';

// Turn off CSS animations during tests so Bootstrap modals open instantly
// instead of fading in (fades can stall in the headless test browser).
// This only affects Cypress runs, not the real site.
Cypress.on('window:before:load', (win) => {
  win.document.addEventListener('DOMContentLoaded', () => {
    const style = win.document.createElement('style');
    style.textContent =
      '*, *::before, *::after { transition: none !important; animation: none !important; }';
    win.document.head.appendChild(style);
  });
});