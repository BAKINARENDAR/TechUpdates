(() => {
  const initSliderForGroup = (group) => {
    if (!group || group.dataset.sliderBound === '1') return;
    group.dataset.sliderBound = '1';

    const slider = document.createElement('div');
    slider.className = 'prep-pill-slider';
    group.insertBefore(slider, group.firstChild);

    const sync = () => {
      const active = group.querySelector('.diff-tab-btn.active');
      if (!active) return;
      slider.style.width = `${active.offsetWidth}px`;
      slider.style.transform = `translateX(${active.offsetLeft - 4}px)`;
    };

    group.addEventListener('click', (e) => {
      if (e.target.closest('.diff-tab-btn')) {
        requestAnimationFrame(sync);
      }
    });

    window.addEventListener('resize', sync);
    requestAnimationFrame(sync);
  };

  const scanGroups = () => {
    document.querySelectorAll('.pill-group').forEach(initSliderForGroup);
  };

  document.addEventListener('DOMContentLoaded', () => {
    scanGroups();
    const observer = new MutationObserver(scanGroups);
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
