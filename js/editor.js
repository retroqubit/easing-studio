/**
 * The draggable curve.
 *
 * SVG user units are the unit square scaled by 100 with y pointing down, so the
 * curve lives at (0,100)→(100,0) and overshoot shows up as negative y. The
 * viewBox is deliberately taller than the unit square to leave that room.
 *
 * Pointer positions are converted with the SVG's own screen CTM rather than
 * `getBoundingClientRect` arithmetic — the element is responsive and may be
 * scaled by a transform, and the CTM already knows about both.
 */
(function (global) {
  'use strict';

  const round = (n) => Math.round(n * 1000) / 1000;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  global.CurveEditor = function (svg, onChange) {
    let values = [0.25, 0.1, 0.25, 1];
    let dragging = null;

    const path = svg.querySelector('#path');
    const legs = [svg.querySelector('#leg1'), svg.querySelector('#leg2')];
    const handles = [svg.querySelector('#h1'), svg.querySelector('#h2')];
    const dot = svg.querySelector('#dot');

    const toSvg = (x, y) => [x * 100, (1 - y) * 100];

    function draw() {
      const [x1, y1, x2, y2] = values;
      const [ax, ay] = toSvg(x1, y1);
      const [bx, by] = toSvg(x2, y2);

      path.setAttribute('d', `M 0 100 C ${ax} ${ay}, ${bx} ${by}, 100 0`);

      legs[0].setAttribute('x1', 0); legs[0].setAttribute('y1', 100);
      legs[0].setAttribute('x2', ax); legs[0].setAttribute('y2', ay);
      legs[1].setAttribute('x1', 100); legs[1].setAttribute('y1', 0);
      legs[1].setAttribute('x2', bx); legs[1].setAttribute('y2', by);

      handles[0].setAttribute('cx', ax); handles[0].setAttribute('cy', ay);
      handles[1].setAttribute('cx', bx); handles[1].setAttribute('cy', by);
    }

    function pointerToUnit(event) {
      const point = svg.createSVGPoint();
      point.x = event.clientX;
      point.y = event.clientY;
      const local = point.matrixTransform(svg.getScreenCTM().inverse());
      return [local.x / 100, 1 - local.y / 100];
    }

    function move(index, x, y) {
      // x is time and time does not run backwards: CSS rejects a control point
      // outside 0–1 on the x axis. y is free, and going outside 0–1 there is
      // how you get a bounce.
      values[index * 2] = round(clamp(x, 0, 1));
      values[index * 2 + 1] = round(y);
      draw();
      if (onChange) onChange(values.slice());
    }

    for (const handle of handles) {
      handle.addEventListener('pointerdown', (e) => {
        dragging = Number(handle.dataset.point) - 1;
        handle.setPointerCapture(e.pointerId);
        e.preventDefault();
      });

      handle.addEventListener('pointerup', (e) => {
        dragging = null;
        handle.releasePointerCapture(e.pointerId);
      });

      handle.addEventListener('pointermove', (e) => {
        if (dragging === null) return;
        const [x, y] = pointerToUnit(e);
        move(dragging, x, y);
      });

      handle.addEventListener('keydown', (e) => {
        const step = e.shiftKey ? 0.1 : 0.01;
        const index = Number(handle.dataset.point) - 1;
        const [x, y] = [values[index * 2], values[index * 2 + 1]];
        if (e.key === 'ArrowLeft') move(index, x - step, y);
        else if (e.key === 'ArrowRight') move(index, x + step, y);
        else if (e.key === 'ArrowUp') move(index, x, y + step);
        else if (e.key === 'ArrowDown') move(index, x, y - step);
        else return;
        e.preventDefault();
      });
    }

    return {
      set(next) {
        values = next.map(round);
        draw();
      },
      get() { return values.slice(); },
      /** Move the travelling dot to a progress position along the curve. */
      mark(progress, eased) {
        if (progress === null) { dot.setAttribute('r', 0); return; }
        dot.setAttribute('r', 3.5);
        const [cx, cy] = toSvg(progress, eased);
        dot.setAttribute('cx', cx);
        dot.setAttribute('cy', cy);
      },
    };
  };
})(window);
