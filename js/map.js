(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const mapWrap = document.querySelector('.map-wrap');
  if (mapWrap) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => mapWrap.classList.add('show'));
    });
  }

  class Walker {
    constructor({ svg, pathEl, name, baseSpeed = 45 }) {
      this.svg = svg;
      this.pathEl = pathEl;
      this.name = name;
      this.len = pathEl.getTotalLength();
      this.pos = Math.random() * this.len;
      this.dir = Math.random() < 0.5 ? 1 : -1;
      this.baseSpeed = baseSpeed;
      this.speed = this._randomSpeed();
      this.lastStampPos = this.pos;
      this.stampEvery = 14;
      this.footIndex = 0;
      this.labelVisibleUntil = 0;
      this.pauseUntil = 0;

      this.labelGroup = this._buildLabel();
    }

    _randomSpeed() {
      return this.baseSpeed * (0.75 + Math.random() * 0.6);
    }

    _buildLabel() {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'walker-label');

      const text = document.createElementNS(SVG_NS, 'text');
      text.textContent = this.name;
      g.appendChild(text);

      const padX = 8;
      const ribbon = document.createElementNS(SVG_NS, 'path');
      ribbon.setAttribute('class', 'ribbon');
      g.insertBefore(ribbon, text);

      this.svg.querySelector('.walker-labels').appendChild(g);

      // size the ribbon once the text has been laid out
      requestAnimationFrame(() => {
        const bbox = text.getBBox();
        const w = bbox.width + padX * 2;
        const h = bbox.height + 6;
        const x0 = -w / 2;
        const y0 = -h / 2;
        const tail = 5;
        ribbon.setAttribute(
          'd',
          `M${x0},${y0} L${x0 + w},${y0} L${x0 + w + tail},${y0 + h / 2} L${x0 + w},${y0 + h} L${x0},${y0 + h} L${x0 - tail},${y0 + h / 2} Z`
        );
      });

      return g;
    }

    _flashLabel(duration = 2200) {
      this.labelVisibleUntil = performance.now() + duration;
      this.labelGroup.classList.add('visible');
    }

    _stampFootprint(pt, angleDeg) {
      const side = this.footIndex++ % 2 === 0 ? 1 : -1;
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
      this.svg.querySelector('.footsteps-layer').appendChild(use);

      requestAnimationFrame(() => {
        use.style.opacity = '0';
      });
      setTimeout(() => use.remove(), 4000);
    }

    step(now, dt) {
      if (now < this.pauseUntil) return;

      this.pos += this.dir * this.speed * dt;

      if (this.pos >= this.len) {
        this.pos = this.len;
        this.dir = -1;
        this._onTurn(now);
      } else if (this.pos <= 0) {
        this.pos = 0;
        this.dir = 1;
        this._onTurn(now);
      }

      const pt = this.pathEl.getPointAtLength(this.pos);
      const aheadLen = Math.min(this.len, Math.max(0, this.pos + this.dir * 2));
      const pt2 = this.pathEl.getPointAtLength(aheadLen);
      const angle = (Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180) / Math.PI;

      this.labelGroup.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${(pt.y - 13).toFixed(1)})`);
      if (now > this.labelVisibleUntil) {
        this.labelGroup.classList.remove('visible');
      }

      if (Math.abs(this.pos - this.lastStampPos) >= this.stampEvery) {
        this._stampFootprint(pt, angle);
        this.lastStampPos = this.pos;
      }
    }

    _onTurn(now) {
      this.speed = this._randomSpeed();
      // petite pause aléatoire au bout du chemin, et le nom s'affiche
      this.pauseUntil = now + (Math.random() * 900 + 200);
      this._flashLabel();
    }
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
      { pathId: 'path-rdc-z2', name: 'MT', baseSpeed: 18 },
      { pathId: 'path-rdc-galnord', name: 'Roseau 133', baseSpeed: 24 },
    ]),
    ...initFloor('floor-1er', [
      { pathId: 'path-1er-z2', name: 'MT', baseSpeed: 18 },
    ]),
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
