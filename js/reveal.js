// Orchestre la séquence d'apparition du poster : chaque zone est d'abord
// esquissée à l'encre (tracé SVG), puis l'esquisse s'efface tandis que la
// vraie image apparaît à sa place. La grande illustration centrale garde
// l'effet de tâche d'encre déjà en place ; le sceau rouge reçoit un petit
// numéro de "tampon qui tombe" avant de se fondre dans l'image révélée.
window.startPosterReveal = function startPosterReveal() {
  const root = document.getElementById('posterReveal');
  if (!root || root.dataset.started === 'true') return;
  root.dataset.started = 'true';

  function playZone(n, delay) {
    const band = root.querySelector(`.poster-band--${n}`);
    const sketch = root.querySelector(`.poster-sketch--${n}`);
    setTimeout(() => {
      if (sketch) sketch.classList.add('draw');
    }, delay);
    setTimeout(() => {
      if (band) band.classList.add('show');
      if (sketch) sketch.classList.add('fade-out');
    }, delay + 900);
  }

  // 1: bannière, 2: titre, 3: banderole "Cluny", 6: texte chiffré du bas.
  playZone(1, 0);
  playZone(2, 1300);
  playZone(3, 2600);

  // 4: la grande illustration, révélée en tâche d'encre (plus lente).
  setTimeout(() => {
    const band4 = root.querySelector('.poster-band--4');
    if (band4) band4.classList.add('show');
  }, 3800);

  // 5: le sceau tombe en place, puis se dissout dans l'illustration déjà visible.
  const seal = document.getElementById('posterSeal');
  setTimeout(() => {
    if (seal) seal.classList.add('stamp');
  }, 7600);
  setTimeout(() => {
    if (seal) seal.classList.add('dissolve');
  }, 8400);

  playZone(6, 8600);
};
