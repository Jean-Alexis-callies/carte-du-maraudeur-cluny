(() => {
  const micBtn = document.getElementById('micBtn');
  const micHint = document.getElementById('micHint');
  const listeningIndicator = document.getElementById('listeningIndicator');
  const feedbackEl = document.getElementById('feedbackMsg');
  const fallbackForm = document.getElementById('fallbackForm');
  const fallbackInput = document.getElementById('fallbackInput');
  const revealSection = document.getElementById('reveal');

  // Mots-clés requis pour un matching "souple" : tolère les erreurs de
  // transcription (ponctuation, accents, "solennellement" mal entendu, etc.)
  const REQUIRED_KEYWORDS = ['jure', 'mauvais'];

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
    return REQUIRED_KEYWORDS.every((k) => n.includes(k));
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
    micHint.classList.add('hidden');
    listeningIndicator.classList.add('hidden');
    fallbackForm.classList.add('hidden');
    revealSection.classList.remove('hidden');
    requestAnimationFrame(() => revealSection.classList.add('show'));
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
      for (let i = 0; i < alternatives.length; i++) {
        if (isGoodPhrase(alternatives[i].transcript)) {
          matched = true;
          break;
        }
      }
      if (matched) {
        revealMap();
      } else {
        showFailure();
      }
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
    micHint.classList.add('hidden');
    fallbackForm.classList.remove('hidden');

    fallbackForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (isGoodPhrase(fallbackInput.value)) {
        revealMap();
      } else {
        showFailure();
        fallbackInput.value = '';
      }
    });
  }
})();
