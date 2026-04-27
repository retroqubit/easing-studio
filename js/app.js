(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const status = $('status');

  const PRESETS = [
    { name: 'linear', v: [0, 0, 1, 1] },
    { name: 'ease', v: [0.25, 0.1, 0.25, 1] },
    { name: 'ease-in', v: [0.42, 0, 1, 1] },
    { name: 'ease-out', v: [0, 0, 0.58, 1] },
    { name: 'ease-in-out', v: [0.42, 0, 0.58, 1] },
    { name: 'standard', v: [0.2, 0, 0, 1] },
    { name: 'decelerate', v: [0, 0, 0, 1] },
    { name: 'back out', v: [0.34, 1.56, 0.64, 1] },
    { name: 'anticipate', v: [0.68, -0.55, 0.27, 1.55] },
    { name: 'snap', v: [0.9, 0, 0.1, 1] },
  ];

  let values = [0.25, 0.1, 0.25, 1];
  let mode = 'preview';
  let editor = null;
  let preview = null;

  function setStatus(text, kind) {
    status.textContent = text;
    status.className = 'status' + (kind ? ' ' + kind : '');
  }

  const trim = (n) => String(Number(n.toFixed(3)));
  const cssValue = () => `cubic-bezier(${values.map(trim).join(', ')})`;

  function springSettings() {
    return {
      mass: Number($('mass').value),
      stiffness: Number($('stiffness').value),
      damping: Number($('damping').value),
      velocity: Number($('velocity').value),
    };
  }

  function currentEase() {
    if (mode === 'spring') {
      const sim = window.Spring.simulate(springSettings());
      return window.Spring.easing(sim.points);
    }
    return window.Bezier.easing(values[0], values[1], values[2], values[3]);
  }

  function duration() { return Number($('duration').value); }

  function renderCss() {
    const ease = cssValue();
    $('css').textContent =
      `:root {\n  --ease-custom: ${ease};\n}\n\n` +
      `.card {\n  transition: transform ${duration()}ms var(--ease-custom),\n` +
      `              opacity ${duration()}ms var(--ease-custom);\n}\n\n` +
      `@keyframes rise {\n  from { transform: translateY(12px); opacity: 0; }\n` +
      `  to   { transform: none;                opacity: 1; }\n}\n\n` +
      `.card--entering {\n  animation: rise ${duration()}ms ${ease} both;\n}`;
  }

  function renderSpring() {
    const sim = window.Spring.simulate(springSettings());
    const stops = window.Spring.resample(sim.points, 100);
    const ramp = window.Spring.toLinear(stops);

    $('spring-css').textContent =
      `.card {\n  transition: transform ${Math.round(sim.duration * 1000)}ms ${ramp};\n}`;

    const line = stops.map(([x, v], i) => `${i ? 'L' : 'M'} ${(x * 100).toFixed(2)} ${((1 - v) * 100).toFixed(2)}`).join(' ');
    $('spring-plot').innerHTML =
      `<rect class="frame" x="0" y="0" width="100" height="100"></rect>` +
      `<line class="rest" x1="0" y1="0" x2="100" y2="0"></line>` +
      `<path class="line" d="${line}"></path>`;

    for (const key of ['mass', 'stiffness', 'damping', 'velocity']) {
      $(key + '-v').textContent = $(key).value;
    }

    return sim;
  }

  function describe() {
    if (mode === 'spring') {
      const sim = renderSpring();
      setStatus(
        `spring · settles in ${Math.round(sim.duration * 1000)}ms · ` +
        `${sim.crossings} crossing${sim.crossings === 1 ? '' : 's'}` +
        (sim.settled ? '' : ' · did not settle within 10s'),
        sim.settled ? 'ok' : 'err'
      );
      return;
    }

    const e = window.Bezier.extremes(values[0], values[1], values[2], values[3]);
    const notes = [cssValue()];
    if (e.overshoots) notes.push(`overshoots to ${e.max.toFixed(2)}`);
    if (e.undershoots) notes.push(`dips to ${e.min.toFixed(2)}`);
    setStatus(notes.join(' · '));
  }

  function sync(next, from) {
    values = next;
    if (from !== 'editor') editor.set(values);
    if (from !== 'numbers') {
      ['x1', 'y1', 'x2', 'y2'].forEach((id, i) => { $(id).value = trim(values[i]); });
    }

    $('value').textContent = cssValue();
    for (const button of document.querySelectorAll('.preset')) {
      button.classList.toggle('is-on', button.dataset.values === values.map(trim).join(','));
    }

    renderCss();
    describe();
    play();
  }

  function play() {
    preview.play(currentEase(), duration());
  }

  editor = window.CurveEditor($('curve'), (next) => sync(next, 'editor'));

  preview = window.Preview({
    move: $('p-move'),
    scale: $('p-scale'),
    fade: $('p-fade'),
    spin: $('p-spin'),
    bar: $('p-bar'),
    rail: $('p-move').parentElement,
  }, (progress, value) => {
    if (mode === 'spring') return;
    editor.mark(progress, value);
  });

  $('presets').innerHTML = PRESETS.map((p) =>
    `<button class="preset" data-values="${p.v.map(trim).join(',')}">${p.name}</button>`).join('');

  $('presets').addEventListener('click', (e) => {
    const button = e.target.closest('.preset');
    if (!button) return;
    sync(button.dataset.values.split(',').map(Number), 'preset');
  });

  for (const id of ['x1', 'y1', 'x2', 'y2']) {
    $(id).addEventListener('input', () => {
      const next = ['x1', 'y1', 'x2', 'y2'].map((k) => Number($(k).value) || 0);
      sync(next, 'numbers');
    });
  }

  for (const tab of document.querySelectorAll('.tab')) {
    tab.addEventListener('click', () => {
      mode = tab.dataset.panel;
      for (const t of document.querySelectorAll('.tab')) t.classList.toggle('is-on', t === tab);
      for (const panel of document.querySelectorAll('.panel')) {
        panel.classList.toggle('hidden', panel.id !== tab.dataset.panel);
      }
      editor.mark(null);
      describe();
      play();
    });
  }

  for (const key of ['mass', 'stiffness', 'damping', 'velocity']) {
    $(key).addEventListener('input', () => { describe(); play(); });
  }

  $('duration').addEventListener('input', () => {
    $('durval').textContent = duration() + 'ms';
    renderCss();
    play();
  });

  $('btn-play').addEventListener('click', play);
  $('btn-reset').addEventListener('click', () => sync([0.25, 0.1, 0.25, 1], 'preset'));

  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(label + ' copied.', 'ok');
    } catch {
      setStatus('Clipboard blocked by the browser — serve the page over http to enable it.', 'err');
    }
  }

  $('btn-copy').addEventListener('click', () => copy($('css').textContent, 'CSS'));
  $('btn-copy-spring').addEventListener('click', () => copy($('spring-css').textContent, 'Ramp'));

  $('btn-share').addEventListener('click', () => {
    const url = new URL(location.href);
    url.search = new URLSearchParams({ c: values.map(trim).join(','), d: duration() }).toString();
    copy(url.toString(), 'Link');
  });

  // ?c=x1,y1,x2,y2&d=<ms>
  const params = new URLSearchParams(location.search);
  const shared = (params.get('c') || '').split(',').map(Number);
  if (shared.length === 4 && shared.every((n) => Number.isFinite(n))) values = shared;
  if (params.get('d')) $('duration').value = params.get('d');
  $('durval').textContent = duration() + 'ms';

  renderSpring();
  sync(values, 'init');
})();
