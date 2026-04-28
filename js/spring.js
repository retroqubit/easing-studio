/**
 * A damped spring, simulated rather than approximated.
 *
 * Springs are the one easing people reach for that no cubic-bezier can express:
 * a bezier has two control points and a spring can cross its target several
 * times. So this integrates the real equation
 *
 *     m·x″ = −k·x − c·x′
 *
 * from rest to settled, and then resamples the result as a CSS `linear()` ramp,
 * which can hold as many stops as it likes.
 *
 * Integration is semi-implicit Euler at a fixed 1/600s step. It is not the most
 * accurate integrator available, but it is stable for stiff springs, which
 * matters more here than the fourth decimal place.
 */
(function (global) {
  'use strict';

  const STEP = 1 / 600;
  const MAX_SECONDS = 10;
  const REST_DISPLACEMENT = 0.001;
  const REST_VELOCITY = 0.001;

  /**
   * @returns {{ points: Array<[number, number]>, duration: number,
   *             settled: boolean, peak: number, crossings: number }}
 *          `peak` is the highest value reached, so 1 means no overshoot.
   */
  function simulate({ mass = 1, stiffness = 180, damping = 12, velocity = 0 } = {}) {
    let displacement = -1;      // starting at 0, resting at 1
    let v = velocity;
    let t = 0;
    let peak = 1;
    let crossings = 0;
    let previous = displacement;

    const points = [[0, 0]];

    while (t < MAX_SECONDS) {
      const acceleration = (-stiffness * displacement - damping * v) / mass;
      v += acceleration * STEP;
      displacement += v * STEP;
      t += STEP;

      const value = 1 + displacement;
      points.push([t, value]);
      // The peak worth reporting is the overshoot past the target, not the
      // full travel from 0 — every spring covers that.
      if (value > peak) peak = value;
      if (previous < 0 !== displacement < 0) crossings++;
      previous = displacement;

      if (Math.abs(displacement) < REST_DISPLACEMENT && Math.abs(v) < REST_VELOCITY) break;
    }

    // Snap the tail to the target so the exported ramp ends at exactly 1.
    points.push([t, 1]);

    return { points, duration: t, settled: t < MAX_SECONDS, peak, crossings };
  }

  /** Resample a simulation onto `count` evenly spaced stops. */
  function resample(points, count) {
    const duration = points[points.length - 1][0];
    const out = [];
    let cursor = 0;

    for (let i = 0; i <= count; i++) {
      const t = (i / count) * duration;
      while (cursor < points.length - 2 && points[cursor + 1][0] < t) cursor++;

      const [t0, v0] = points[cursor];
      const [t1, v1] = points[Math.min(cursor + 1, points.length - 1)];
      const span = t1 - t0;
      const value = span > 0 ? v0 + ((v1 - v0) * (t - t0)) / span : v1;
      out.push([i / count, value]);
    }

    out[0][1] = 0;
    out[out.length - 1][1] = 1;
    return out;
  }

  /**
   * Format as `linear(0, 0.42 12%, …, 1)`. Stops whose value is within
   * `tolerance` of the straight line between their neighbours are dropped —
   * a settled tail is dozens of identical stops otherwise.
   */
  function toLinear(stops, tolerance = 0.002) {
    const kept = [stops[0]];

    for (let i = 1; i < stops.length - 1; i++) {
      const [px, pv] = kept[kept.length - 1];
      const [nx, nv] = stops[i + 1];
      const [x, v] = stops[i];
      const interpolated = pv + ((nv - pv) * (x - px)) / (nx - px);
      if (Math.abs(v - interpolated) > tolerance) kept.push(stops[i]);
    }

    kept.push(stops[stops.length - 1]);

    const body = kept.map(([x, v], i) => {
      const value = Number(v.toFixed(4));
      if (i === 0 || i === kept.length - 1) return String(value);
      return `${value} ${Math.round(x * 1000) / 10}%`;
    });

    return `linear(${body.join(', ')})`;
  }

  /** An easing function over 0–1 progress, for the preview. */
  function easing(points) {
    const duration = points[points.length - 1][0];
    return (progress) => {
      const t = progress * duration;
      let lo = 0;
      let hi = points.length - 1;
      while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (points[mid][0] <= t) lo = mid; else hi = mid;
      }
      const [t0, v0] = points[lo];
      const [t1, v1] = points[hi];
      const span = t1 - t0;
      return span > 0 ? v0 + ((v1 - v0) * (t - t0)) / span : v1;
    };
  }

  global.Spring = { simulate, resample, toLinear, easing };
})(window);
