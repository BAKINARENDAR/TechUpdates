document.addEventListener('DOMContentLoaded', () => {
  const tiles = document.querySelectorAll('.company-tile');
  const hint = document.getElementById('chainHint');

  tiles.forEach((tile) => {
    tile.addEventListener('click', () => {
      tile.classList.remove('wiggle');
      void tile.offsetWidth;
      tile.classList.add('wiggle');

      const name = tile.getAttribute('data-company');
      if (hint && name) {
        hint.textContent = `Dreaming of ${name}? Check the Jobs page for the latest openings!`;
      }
    });
  });

  const faqButtons = document.querySelectorAll('.faq-question');
  faqButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.parentElement;
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item').forEach((el) => el.classList.remove('open'));
      if (!isOpen) item.classList.add('open');
    });
  });
});