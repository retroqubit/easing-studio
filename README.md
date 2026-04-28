# Easing Studio

Drag a cubic-bezier curve, watch it drive a real animation, and copy the CSS. When a bezier will not do, simulate a spring and export it as a `linear()` ramp.

**Live:** https://retroqubit.github.io/easing-studio/

## Why

Easing is judged by eye, but most curve editors show you the curve and a single sliding dot. A curve that looks graceful on a dot can be seasick on a scaling card, so the preview here runs four properties — translate, scale, opacity, rotation — off one clock, at a duration you choose. Duration and curve are not separable in practice; a curve that reads as "snappy" at 200ms reads as "broken" at 1200ms.

The second half is springs. A spring is the easing people actually want for anything that appears, and no cubic-bezier can express one: a bezier has two control points, a spring can cross its target five times on the way to rest. So Easing Studio integrates the real equation

```
m·x″ = −k·x − c·x′
```

and resamples the result into `linear()`, which can hold as many stops as it needs:

```css
.card {
  transition: transform 1292ms linear(0, 0.041 1.7%, 0.286 5%, 0.906 11.7%, 1.206 20%, …, 1);
}
```

## Features

- **Draggable curve** on an SVG stage with room above and below the unit square, so overshoot is visible rather than clipped.
- **Keyboard nudging** — focus a handle and use the arrow keys, `Shift` for coarse steps.
- **Numeric fields** kept in sync with the handles in both directions.
- **Ten presets**, including the CSS keywords, the Material curves, and a couple with overshoot.
- **Live preview** across four properties plus a progress bar, with a dot tracking the current point on the curve.
- **Spring simulator** — mass, stiffness, damping and initial velocity, with a settle time and crossing count.
- **`linear()` export** with redundant stops removed, so a settled tail is not fifty identical numbers.
- **Shareable links** — `?c=<x1,y1,x2,y2>&d=<ms>`.

## How the curve is solved

A cubic bezier is parametric: both x and y are functions of `t`. Animation needs y at a given *time*, so every sample costs an inversion — find the `t` whose x equals the elapsed fraction, then evaluate y there.

`js/bezier.js` uses Newton–Raphson, which converges in a few iterations for well-behaved curves and diverges on the flat ones — `cubic-bezier(0, 1, 1, 0)` has stretches where the x slope is near zero. When the slope drops below a threshold it falls back to bisection, which is slower but cannot diverge. This is the same shape of solution the browsers use.

## Running locally

No build step, no dependencies:

```bash
git clone https://github.com/retroqubit/easing-studio.git
cd easing-studio
python3 -m http.server 8000
# open http://localhost:8000
```

## Project layout

```
index.html        markup and layout
css/style.css     theming via custom properties
js/bezier.js      the cubic-bezier solver and curve sampling
js/editor.js      the draggable SVG stage
js/spring.js      spring integration, resampling and linear() output
js/preview.js     the preview strip, driven from one clock
js/app.js         presets, CSS output, share links
```

## Notes

`linear()` needs a reasonably current browser. Where it is missing the ramp degrades to a linear transition, which is the correct fallback — it is what the function name says.

## License

MIT — see [LICENSE](LICENSE).
