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
    "Tu te tuysseras",
    "Pas lar's, essaye encore",
    "T'es Zasser's ? essaye encore",
    "C'est reun's, essaye encore",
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

  // Révèle le texte entendu d'un coup, comme une encre qui s'imprègne
  // dans la page.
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

  if (SpeechRecognitionImpl) {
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
