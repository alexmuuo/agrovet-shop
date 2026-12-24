import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { isChristmasSeason } from "./season";

// Snow is kept off staff screens (admin, cashier) and the checkout so that
// nothing moves around the places where people work or pay.
const NO_SNOW_PREFIXES = ["/admin", "/cashier", "/checkout"];

function snowAllowed(pathname) {
  return !NO_SNOW_PREFIXES.some(
    (prefix) =>
      pathname === prefix ||
      pathname.startsWith(`${prefix}/`) ||
      pathname.startsWith(`${prefix}-`)
  );
}

function SeasonalDecor() {
  const { pathname } = useLocation();
  const canvasRef = useRef(null);

  const enabled = isChristmasSeason() && snowAllowed(pathname);

  useEffect(() => {
    if (!enabled) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    // People who ask their device for less motion get no snowfall.
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    if (reducedMotion.matches) return undefined;

    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let flakes = [];
    let frameId = 0;
    let lastTime = 0;

    const makeFlake = (anywhere) => {
      const r = 1 + Math.random() * 2.6;

      return {
        baseX: Math.random() * width,
        y: anywhere ? Math.random() * height : -10,
        r,
        speed: 0.3 + r * 0.32,
        phase: Math.random() * Math.PI * 2,
        phaseSpeed: 0.004 + Math.random() * 0.01,
        sway: 8 + Math.random() * 14,
      };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target =
        width < 576 ? 30 : Math.min(80, Math.round(width / 20));

      while (flakes.length < target) flakes.push(makeFlake(true));
      if (flakes.length > target) flakes = flakes.slice(0, target);
    };

    const draw = (time) => {
      const elapsed = Math.min(time - lastTime || 16, 50);
      lastTime = time;
      const step = elapsed / 16.67;

      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 0.8;
      ctx.fillStyle = "rgba(255, 255, 255, 0.93)";
      ctx.strokeStyle = "rgba(120, 150, 175, 0.55)";

      flakes.forEach((flake, index) => {
        flake.y += flake.speed * step;
        flake.phase += flake.phaseSpeed * step;

        if (flake.y > height + 10) {
          flakes[index] = makeFlake(false);
          return;
        }

        const x = flake.baseX + Math.sin(flake.phase) * flake.sway;

        ctx.beginPath();
        ctx.arc(x, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      frameId = window.requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    frameId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas ref={canvasRef} className="xmas-snow" aria-hidden="true" />
  );
}

export default SeasonalDecor;
