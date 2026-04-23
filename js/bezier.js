/**
 * cubic-bezier(x1, y1, x2, y2), solved the way the browser solves it.
 *
 * The curve is parametric: both x and y are functions of t. Animation needs
 * y at a given *time*, so every sample costs an inversion — find the t whose
 * x equals the elapsed fraction, then evaluate y there.
 *
 * Newton–Raphson converges in a handful of iterations for well-behaved curves
 * and diverges for the flat ones (`cubic-bezier(0, 1, 1, 0)` has stretches
 * where the x slope is near zero). Bisection is slower but cannot diverge, so
 * it takes over whenever the slope is too small to trust.
 */
(function (global) {
  'use strict';

  const NEWTON_ITERATIONS = 8;
  const NEWTON_MIN_SLOPE = 0.001;
  const SUBDIVISION_EPSILON = 1e-7;
  const SUBDIVISION_MAX = 32;

  const A = (a, b) => 1 - 3 * b + 3 * a;
  const B = (a, b) => 3 * b - 6 * a;
  const C = (a) => 3 * a;

  /** Value of the 1-D bezier with control points (0, a, b, 1) at t. */
  function calc(t, a, b) {
    return ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
  }

  /** d/dt of the above. */
  function slope(t, a, b) {
    return 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
  }

  function newton(x, guess, x1, x2) {
    let t = guess;
    for (let i = 0; i < NEWTON_ITERATIONS; i++) {
      const d = slope(t, x1, x2);
      if (Math.abs(d) < NEWTON_MIN_SLOPE) return null;
      t -= (calc(t, x1, x2) - x) / d;
    }
    return t;
  }

  function bisect(x, lo, hi, x1, x2) {
    let mid = 0;
    let i = 0;
    do {
      mid = lo + (hi - lo) / 2;
      const error = calc(mid, x1, x2) - x;
      if (error > 0) hi = mid; else lo = mid;
    } while (Math.abs(calc(mid, x1, x2) - x) > SUBDIVISION_EPSILON && ++i < SUBDIVISION_MAX);
    return mid;
  }

  /**
   * @returns {function(number): number} progress → eased progress
   */
  function easing(x1, y1, x2, y2) {
    // The identity curve is common enough to be worth not solving.
    if (x1 === y1 && x2 === y2) return (x) => x;

    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      const t = newton(x, x, x1, x2);
      const solved = t !== null && t >= 0 && t <= 1 ? t : bisect(x, 0, 1, x1, x2);
      return calc(solved, y1, y2);
    };
  }

  /** `count` evenly spaced [x, y] samples along the curve. */
  function sample(x1, y1, x2, y2, count) {
    const ease = easing(x1, y1, x2, y2);
    const points = [];
    for (let i = 0; i <= count; i++) {
      const x = i / count;
      points.push([x, ease(x)]);
    }
    return points;
  }

  /** How far the curve leaves the 0–1 band, which is where the bounce lives. */
  function extremes(x1, y1, x2, y2) {
    let min = 0;
    let max = 1;
    for (const [, y] of sample(x1, y1, x2, y2, 100)) {
      if (y < min) min = y;
      if (y > max) max = y;
    }
    return { min, max, overshoots: max > 1.0001, undershoots: min < -0.0001 };
  }

  global.Bezier = { easing, sample, extremes, calc, slope };
})(window);
