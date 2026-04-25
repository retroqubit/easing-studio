/**
 * Drives the preview strip from the curve.
 *
 * Every track is animated from the same clock so the differences between them
 * are the curve's doing and not the browser's. Using the tool's own solver
 * rather than handing `cubic-bezier(...)` to the CSS engine also means the
 * spring tab — which has no bezier — animates through exactly the same path.
 */
(function (global) {
  'use strict';

  global.Preview = function (elements, onFrame) {
    let raf = 0;
    let start = 0;

    function apply(progress, value) {
      elements.move.style.transform = `translateX(${value * (elements.rail.clientWidth - 42)}px)`;
      elements.scale.style.transform = `scale(${0.4 + value * 1.1})`;
      elements.fade.style.opacity = String(0.1 + value * 0.9);
      elements.spin.style.transform = `rotate(${value * 180}deg)`;
      elements.bar.style.width = `${Math.max(0, Math.min(1, value)) * 100}%`;
      if (onFrame) onFrame(progress, value);
    }

    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    }

    return {
      /**
       * @param {function(number): number} ease progress → value
       * @param {number} duration in milliseconds
       */
      play(ease, duration) {
        stop();
        start = performance.now();

        const step = (now) => {
          const progress = Math.min(1, (now - start) / duration);
          apply(progress, ease(progress));
          if (progress < 1) raf = requestAnimationFrame(step);
          else { raf = 0; if (onFrame) onFrame(null, 1); }
        };

        raf = requestAnimationFrame(step);
      },
      stop,
      reset() { stop(); apply(0, 0); },
    };
  };
})(window);
