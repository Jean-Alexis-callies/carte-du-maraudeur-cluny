(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const mapWrap = document.querySelector('.map-wrap');
  if (mapWrap) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => mapWrap.classList.add('show'));
    });
  }

  // --- Fermeture vocale : "Méfait accompli" referme la carte, même
  // principe de reconnaissance souple que le serment de l'accueil. ---
  const micBtn = document.getElementById('micBtn');
  const listeningIndicator = document.getElementById('listeningIndicator');
  const transcriptEl = document.getElementById('transcriptDisplay');
  const feedbackEl = document.getElementById('feedbackMsg');
  const fallbackForm = document.getElementById('fallbackForm');
  const fallbackInput = document.getElementById('fallbackInput');

  // "Méfait accompli" est souvent mal entendu ("mes fesses", "mes fêtes",
  // "mets fait"...) : on tolère tout ce qui sonne comme "me(s)/mets
  // fait/fesse/fête(s)", suivi d'un mot qui commence par "accompli"
  // (accompli, accomplie, accomplis...).
  const SOUNDS_LIKE_MEFAIT = /\b(?:mets?|mes?)\s*(fe?s+es?|fe?te?s?|fait?s?)\b/;
  const OPTIONAL_KEYWORDS = ['accompli'];

  const FAILURE_MESSAGES = [
    "La carte reste ouverte. Ce n'est pas encore la formule.",
    "Il faut prononcer le méfait accompli pour la refermer.",
    "La carte n'a pas entendu de méfait... accompli.",
  ];

  function normalize(str) {
    return str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isClosingPhrase(transcript) {
    const n = normalize(transcript);
    return SOUNDS_LIKE_MEFAIT.test(n) && OPTIONAL_KEYWORDS.some((k) => n.includes(k));
  }

  function renderTranscript(text, onDone) {
    transcriptEl.classList.remove('write-in');
    transcriptEl.textContent = '';
    void transcriptEl.offsetWidth;
    transcriptEl.textContent = text.trim();
    transcriptEl.classList.add('write-in');

    const PHRASE_ANIM_MS = 1400;
    if (onDone) setTimeout(onDone, PHRASE_ANIM_MS);
  }

  function showFailure() {
    const msg = FAILURE_MESSAGES[Math.floor(Math.random() * FAILURE_MESSAGES.length)];
    feedbackEl.classList.remove('write-in');
    feedbackEl.textContent = '';
    void feedbackEl.offsetWidth;
    feedbackEl.textContent = msg;
    feedbackEl.classList.add('write-in');
  }

  function closeMap() {
    if (micBtn) micBtn.disabled = true;
    // Le mic/la transcription s'effacent vite, puis la carte se referme
    // en encre sur les 7s de la transition --map-ink-r, pour un vrai
    // fondu mystérieux avant le retour à l'accueil.
    mapWrap.classList.add('closing');
    mapWrap.classList.remove('show');
    setTimeout(() => {
      window.location.href = 'index.html';
    }, 7000);
  }

  // Demande l'autorisation du micro dès le chargement de la page si elle
  // n'a pas déjà été accordée, au lieu d'attendre le premier clic sur le
  // bouton (qui la déclenche de toute façon implicitement via
  // recognition.start(), mais sans qu'on puisse réagir à un refus avant
  // que l'utilisateur ait déjà essayé de parler).
  function ensureMicPermission() {
    if (!navigator.permissions || !navigator.permissions.query) return;

    navigator.permissions
      .query({ name: 'microphone' })
      .then((status) => {
        const react = () => {
          if (status.state === 'denied') {
            feedbackEl.textContent =
              "La carte a besoin d'entendre ta voix : autorise le micro dans les réglages du navigateur.";
          } else if (status.state === 'prompt') {
            // Déclenche la demande d'autorisation du navigateur tout de
            // suite ; on ne garde pas le flux, SpeechRecognition gère sa
            // propre capture ensuite.
            navigator.mediaDevices
              .getUserMedia({ audio: true })
              .then((stream) => stream.getTracks().forEach((track) => track.stop()))
              .catch(() => {
                /* Refusé ou pas de micro : le clic sur le bouton réessaiera normalement. */
              });
          }
        };
        react();
        status.onchange = react;
      })
      .catch(() => {
        /* API Permissions indisponible pour "microphone" sur ce navigateur :
           tant pis, le clic sur le micro déclenchera la demande comme avant. */
      });
  }

  const SpeechRecognitionImpl = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (SpeechRecognitionImpl && micBtn) {
    ensureMicPermission();

    const recognition = new SpeechRecognitionImpl();
    recognition.lang = 'fr-FR';
    recognition.interimResults = false;
    recognition.maxAlternatives = 4;

    let listening = false;

    micBtn.addEventListener('click', () => {
      if (listening) return;
      feedbackEl.textContent = '';
      transcriptEl.textContent = '';
      listeningIndicator.classList.remove('hidden');
      micBtn.classList.add('listening');
      try {
        recognition.start();
        listening = true;
      } catch (e) {
        /* already started, ignore */
      }
    });

    recognition.addEventListener('result', (event) => {
      const alternatives = event.results[0];
      let matched = false;
      let chosen = alternatives[0].transcript;
      for (let i = 0; i < alternatives.length; i++) {
        if (isClosingPhrase(alternatives[i].transcript)) {
          matched = true;
          chosen = alternatives[i].transcript;
          break;
        }
      }
      renderTranscript(chosen, () => {
        if (matched) closeMap();
        else showFailure();
      });
    });

    recognition.addEventListener('end', () => {
      listening = false;
      listeningIndicator.classList.add('hidden');
      micBtn.classList.remove('listening');
    });

    recognition.addEventListener('error', (event) => {
      listening = false;
      listeningIndicator.classList.add('hidden');
      micBtn.classList.remove('listening');
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        feedbackEl.textContent = "La carte a besoin d'entendre ta voix : autorise le micro.";
      } else if (event.error === 'no-speech') {
        feedbackEl.textContent = "La carte n'a rien entendu. Approche-toi et réessaie.";
      } else {
        showFailure();
      }
    });
  } else if (micBtn) {
    // Navigateur sans reconnaissance vocale : repli sur un champ texte.
    micBtn.classList.add('hidden');
    fallbackForm.classList.remove('hidden');

    fallbackForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = fallbackInput.value;
      const matched = isClosingPhrase(value);
      renderTranscript(value, () => {
        if (matched) closeMap();
        else showFailure();
      });
      fallbackInput.value = '';
    });
  }

  // --- Marcheurs ---
  const LABEL_ASSETS = {
    'MT': { href: 'assets/img/etiquette-mt.webp', width: 93, ratio: 1160 / 313 },
    'Roseau 133': { href: 'assets/img/etiquette-roseau.webp', width: 127, ratio: 1173 / 339 },
    '.onscrit': { href: 'assets/img/etiquette-onscrit.webp', width: 107, ratio: 1036 / 318 },
  };

  function buildLabel(svg, name) {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'walker-label');

    const asset = LABEL_ASSETS[name];
    const w = asset.width;
    const h = w / asset.ratio;
    const img = document.createElementNS(SVG_NS, 'image');
    img.setAttributeNS('http://www.w3.org/1999/xlink', 'href', asset.href);
    img.setAttribute('href', asset.href);
    img.setAttribute('x', -w / 2);
    img.setAttribute('y', -h / 2);
    img.setAttribute('width', w);
    img.setAttribute('height', h);
    g.appendChild(img);

    svg.querySelector('.walker-labels').appendChild(g);
    return g;
  }

  // Un Walker suit un chemin (bouclé en continu avec `loop: true`, ou
  // en aller-retour sinon). Avec `targets` (plusieurs {svg, pathEl}),
  // un seul mouvement est projeté sur chaque chemin : c'est ce qui
  // synchronise MT entre le rez-de-chaussée et le 1er étage.
  class Walker {
    constructor({ svg, pathEl, targets, name, baseSpeed = 45, loop = false }) {
      this.targets = (targets || [{ svg, pathEl }]).map((t) => ({ ...t, len: t.pathEl.getTotalLength() }));
      this.name = name;
      this.baseSpeed = baseSpeed;
      this.loop = loop;
      this.refLen = this.targets[0].len;
      this.pos = Math.random() * this.refLen;
      this.dir = Math.random() < 0.5 ? 1 : -1;
      this.speed = this._randomSpeed();
      this.lastStampPos = this.pos;
      this.stampEvery = 14;
      this.footIndex = 0;
      this.pauseUntil = 0;

      this.labelGroups = this.targets.map((t) => buildLabel(t.svg, name));
    }

    _randomSpeed() {
      return this.baseSpeed * (0.75 + Math.random() * 0.6);
    }

    _stampFootprint(target, pt, angleDeg) {
      const side = this.footIndex % 2 === 0 ? 1 : -1;
      const perpRad = ((angleDeg + 90) * Math.PI) / 180;
      const offset = 3.4 * side;
      const fx = pt.x + Math.cos(perpRad) * offset;
      const fy = pt.y + Math.sin(perpRad) * offset;

      const use = document.createElementNS(SVG_NS, 'use');
      use.setAttributeNS('http://www.w3.org/1999/xlink', 'href', '#footprint');
      use.setAttribute('href', '#footprint');
      use.setAttribute('width', '10');
      use.setAttribute('height', '10');
      use.setAttribute('class', 'footprint');
      // Le symbole #footprint pointe déjà vers +x à rotation 0°, donc on
      // applique directement l'angle de marche, sans décalage additionnel.
      use.setAttribute('transform', `translate(${fx.toFixed(1)} ${fy.toFixed(1)}) rotate(${angleDeg.toFixed(1)}) scale(1.6)`);
      target.svg.querySelector('.footsteps-layer').appendChild(use);

      requestAnimationFrame(() => {
        use.style.opacity = '0';
      });
      setTimeout(() => use.remove(), 4000);
    }

    step(now, dt) {
      if (this.loop) {
        this.pos = ((this.pos + this.speed * dt) % this.refLen + this.refLen) % this.refLen;
      } else {
        if (now < this.pauseUntil) return;

        this.pos += this.dir * this.speed * dt;

        if (this.pos >= this.refLen) {
          this.pos = this.refLen;
          this.dir = -1;
          this._onTurn(now);
        } else if (this.pos <= 0) {
          this.pos = 0;
          this.dir = 1;
          this._onTurn(now);
        }
      }

      const frac = this.refLen === 0 ? 0 : this.pos / this.refLen;
      const aheadFrac = this.loop
        ? (this.pos + 1) % this.refLen / this.refLen
        : Math.min(1, Math.max(0, (this.pos + this.dir * 2) / this.refLen));

      const delta = this.loop
        ? (this.pos - this.lastStampPos + this.refLen) % this.refLen
        : Math.abs(this.pos - this.lastStampPos);
      const stamp = delta >= this.stampEvery;
      if (stamp) {
        this.lastStampPos = this.pos;
        this.footIndex++;
      }

      this.targets.forEach((target, i) => {
        const pt = target.pathEl.getPointAtLength(frac * target.len);
        const pt2 = target.pathEl.getPointAtLength(aheadFrac * target.len);
        const angle = (Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180) / Math.PI;

        this.labelGroups[i].setAttribute('transform', `translate(${pt.x.toFixed(1)} ${(pt.y - 20).toFixed(1)})`);

        if (stamp) this._stampFootprint(target, pt, angle);
      });
    }

    _onTurn(now) {
      this.speed = this._randomSpeed();
      // petite pause aléatoire au bout du chemin
      this.pauseUntil = now + (Math.random() * 900 + 200);
    }
  }

  function targetsFor(svgId, pathIds) {
    const svg = document.getElementById(svgId);
    if (!svg) return [];
    return pathIds.map((pathId) => ({ svg, pathEl: svg.querySelector(`#${pathId}`) }));
  }

  function initFloor(svgId, walkerDefs) {
    const svg = document.getElementById(svgId);
    if (!svg) return [];
    return walkerDefs.map(({ pathId, name, baseSpeed }) => {
      const pathEl = svg.querySelector(`#${pathId}`);
      return new Walker({ svg, pathEl, name, baseSpeed });
    });
  }

  const walkers = [
    ...initFloor('floor-rdc', [
      { pathId: 'path-usins-rdc', name: '.onscrit', baseSpeed: 12 },
    ]),
    ...initFloor('floor-1er', [
      { pathId: 'path-grande-gals-1er', name: 'Roseau 133', baseSpeed: 14 },
      { pathId: 'path-usins-1er', name: '.onscrit', baseSpeed: 12 },
    ]),
    new Walker({
      targets: [
        ...targetsFor('floor-rdc', ['path-z2-loop-rdc']),
        ...targetsFor('floor-1er', ['path-z2-loop-1er']),
      ],
      name: 'MT',
      baseSpeed: 18,
      loop: true,
    }),
  ];

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    walkers.forEach((w) => w.step(now, dt));
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
