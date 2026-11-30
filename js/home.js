(() => {
  const micBtn = document.getElementById('micBtn');
  const listeningIndicator = document.getElementById('listeningIndicator');
  const transcriptEl = document.getElementById('transcriptDisplay');
  const feedbackEl = document.getElementById('feedbackMsg');
  const fallbackForm = document.getElementById('fallbackForm');
  const fallbackInput = document.getElementById('fallbackInput');
  const revealSection = document.getElementById('reveal');

  // Matching souple : "mauvais(es)" est le mot qui porte le sens et doit
  // toujours être reconnu, mais "jure" ou "intentions" suffit en plus pour
  // tolérer qu'un des deux soit mal entendu/avalé par la reconnaissance.
  const REQUIRED_KEYWORD = 'mauvais';
  const OPTIONAL_KEYWORDS = ['jure', 'intention'];

  const FAILURE_MESSAGES = [
    "La carte reste muette. Tes intentions ne sont pas encore assez mauvaises.",
    "Ceci n'est pas la formule, voyageur.",
    "Le parchemin se froisse de mécontentement.",
    "Mr Rusard a été alerté de ta présence.",
    "La carte préfère garder ses secrets.",
    "Hmm… ni assez solennel, ni assez mauvais. Réessaie.",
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

  function isGoodPhrase(transcript) {
    const n = normalize(transcript);
    return n.includes(REQUIRED_KEYWORD) && OPTIONAL_KEYWORDS.some((k) => n.includes(k));
  }

  // Révèle le texte entendu mot par mot, comme une écriture à l'encre.
  function renderTranscript(text, onDone) {
    transcriptEl.innerHTML = '';
    const words = text.trim().split(/\s+/).filter(Boolean);
    const stagger = 260;
    const wordAnim = 1100;

    words.forEach((word, i) => {
      const outer = document.createElement('span');
      outer.className = 'word';
      const inner = document.createElement('span');
      inner.className = 'word-inner';
      inner.textContent = word;
      inner.style.animationDelay = `${i * stagger}ms`;
      outer.appendChild(inner);
      transcriptEl.appendChild(outer);
      if (i < words.length - 1) {
        transcriptEl.appendChild(document.createTextNode(' '));
      }
    });

    const totalDelay = words.length * stagger + wordAnim + 350;
    if (onDone) setTimeout(onDone, totalDelay);
  }

  function showFailure() {
    const msg = FAILURE_MESSAGES[Math.floor(Math.random() * FAILURE_MESSAGES.length)];
    feedbackEl.textContent = msg;
    feedbackEl.classList.remove('shake');
    // force reflow to restart the animation
    void feedbackEl.offsetWidth;
    feedbackEl.classList.add('shake');
  }

  function revealMap() {
    feedbackEl.textContent = '';
    micBtn.disabled = true;
    listeningIndicator.classList.add('hidden');
    fallbackForm.classList.add('hidden');
    revealSection.classList.remove('hidden');
    // Forcer un rendu intermédiaire avant d'ajouter "show", sinon le
    // navigateur saute la transition (l'élément passait de display:none
    // directement à son état final dans la même frame).
    void revealSection.offsetWidth;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => revealSection.classList.add('show'));
    });
  }

  const SpeechRecognitionImpl = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (SpeechRecognitionImpl) {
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
        if (isGoodPhrase(alternatives[i].transcript)) {
          matched = true;
          chosen = alternatives[i].transcript;
          break;
        }
      }
      renderTranscript(chosen, () => {
        if (matched) revealMap();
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
  } else {
    // Navigateur sans reconnaissance vocale : repli sur un champ texte.
    micBtn.classList.add('hidden');
    fallbackForm.classList.remove('hidden');

    fallbackForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = fallbackInput.value;
      const matched = isGoodPhrase(value);
      renderTranscript(value, () => {
        if (matched) revealMap();
        else showFailure();
      });
      fallbackInput.value = '';
    });
  }
})();
