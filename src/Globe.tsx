import { useEffect, useRef, useState } from 'react';
import { Cap } from './Cap.tsx';
import { countryName } from './countries.ts';
import type { Theme } from './useTheme.ts';
import { COARSE_STEP, placeAt, toVector, WORLD, type Line, type Outline, type Place } from './world.ts';

const RAD = Math.PI / 180;
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 14;
const MAX_TILT = 85;
const HOME = { lng: 15, lat: 25, zoom: 1 };
/** Share of the smaller screen side that the globe's radius takes at zoom 1. */
const RADIUS = 0.455;
/** A press that moves less than this many pixels is a click. */
const CLICK_SLOP = 6;
const HIT_PIXELS = 12;

interface View {
  lng: number;
  lat: number;
  zoom: number;
}

const COLORS = {
  light: { high: '#ffffff', low: '#dbe3e7', land: '#aab7be', hover: '#8b9aa3', border: '#eef2f4', selected: '#0d6b6e', glow: 'rgba(70, 100, 115, 0.13)', shade: 'rgba(25, 45, 60, 0.2)' },
  dark: { high: '#1b2a37', low: '#0c1620', land: '#4a5d6c', hover: '#667b8b', border: '#15222d', selected: '#5fd0be', glow: 'rgba(130, 175, 200, 0.2)', shade: 'rgba(0, 0, 0, 0.42)' },
};

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const turn = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/** Draws the globe on a canvas and moves the country badge. Nothing here goes through React while it moves. */
class Engine {
  onHover: (place: Place | null, x: number, y: number) => void = () => {};
  onSelect: (code: string) => void = () => {};
  badge: HTMLElement | null = null;
  selected: Place | undefined;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private colors = COLORS.light;
  private view: View = { ...HOME };
  private width = 0;
  private height = 0;
  private ratio = 1;
  private frame = 0;
  private last = 0;
  private hovered: Place | null = null;
  private spin = { lng: 0, lat: 0 };
  private goal: number | null = null;
  private flight: { from: View; to: View; start: number; duration: number; dip: number } | null = null;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private travelled = 0;
  private movedAt = 0;
  // Rotation for this frame: screen right, screen up and towards the viewer.
  private m = new Float64Array(9);

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser cannot draw the globe');
    this.ctx = ctx;
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
    canvas.addEventListener('pointerleave', this.leave);
    canvas.addEventListener('wheel', this.wheel, { passive: false });
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.frame = -1;
    const { canvas } = this;
    canvas.removeEventListener('pointerdown', this.down);
    canvas.removeEventListener('pointermove', this.move);
    canvas.removeEventListener('pointerup', this.up);
    canvas.removeEventListener('pointercancel', this.up);
    canvas.removeEventListener('pointerleave', this.leave);
    canvas.removeEventListener('wheel', this.wheel);
  }

  resize(width: number, height: number) {
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * this.ratio);
    this.canvas.height = Math.round(height * this.ratio);
    this.draw();
  }

  setTheme(theme: Theme) {
    this.colors = COLORS[theme];
    this.request();
  }

  select(place: Place | undefined, animate: boolean) {
    this.selected = place;
    if (place) {
      // Small countries are shown closer, large ones from further away.
      const zoom = clamp(26 / Math.max(place.span, 4), 1.1, 3.5);
      this.fly({ lng: place.lng, lat: clamp(place.lat, -MAX_TILT, MAX_TILT), zoom }, animate);
    }
    else if (animate && this.view.zoom > HOME.zoom) this.fly({ ...this.view, zoom: HOME.zoom }, true);
    this.request();
  }

  zoomBy(factor: number) {
    this.flight = null;
    this.goal = clamp((this.goal ?? this.view.zoom) * factor, MIN_ZOOM, MAX_ZOOM);
    if (reducedMotion()) {
      this.view.zoom = this.goal;
      this.goal = null;
    }
    this.request();
  }

  turnBy(lng: number, lat: number) {
    this.stop();
    this.fly({ lng: this.view.lng + lng / this.view.zoom, lat: clamp(this.view.lat + lat / this.view.zoom, -MAX_TILT, MAX_TILT), zoom: this.view.zoom }, true, 250);
  }

  private get radius() {
    return Math.min(this.width, this.height) * RADIUS * this.view.zoom;
  }

  private stop() {
    this.flight = null;
    this.goal = null;
    this.spin = { lng: 0, lat: 0 };
  }

  private fly(to: View, animate: boolean, duration?: number) {
    this.stop();
    if (!animate || reducedMotion()) {
      this.view = { ...to, lng: turn(to.lng) };
      this.request();
      return;
    }
    const from = { ...this.view };
    const a = toVector(from.lng, from.lat);
    const b = toVector(to.lng, to.lat);
    const distance = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) / RAD;
    // Long trips pull back in the middle, so the map does not rush past.
    const dip = duration ? 0 : Math.max(0, Math.log(Math.min(from.zoom, to.zoom) / 1.1)) * Math.min(1, distance / 40);
    this.flight = { from, to: { ...to, lng: from.lng + turn(to.lng - from.lng) }, start: performance.now(), duration: duration ?? clamp(600 + distance * 8, 700, 1600), dip };
    this.request();
  }

  private request() {
    if (this.frame === 0) this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    const elapsed = Math.min(50, now - this.last || 16);
    this.last = now;
    const { view, spin } = this;
    let moving = false;

    if (this.flight) {
      const { from, to, start, duration, dip } = this.flight;
      const t = clamp((now - start) / duration, 0, 1);
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      view.lng = turn(from.lng + (to.lng - from.lng) * eased);
      view.lat = from.lat + (to.lat - from.lat) * eased;
      view.zoom = from.zoom * (to.zoom / from.zoom) ** eased * Math.exp(-dip * Math.sin(Math.PI * eased));
      if (t === 1) this.flight = null;
      else moving = true;
    }
    if (this.goal !== null) {
      view.zoom *= (this.goal / view.zoom) ** (1 - Math.exp(-elapsed / 90));
      if (Math.abs(view.zoom / this.goal - 1) < 0.001) this.goal = null;
      else moving = true;
    }
    if (this.pointers.size === 0 && (spin.lng !== 0 || spin.lat !== 0)) {
      this.rotate(spin.lng * elapsed, spin.lat * elapsed);
      const slow = Math.exp(-elapsed / 320);
      spin.lng *= slow;
      spin.lat *= slow;
      if (Math.hypot(spin.lng, spin.lat) * this.radius * RAD < 0.01) this.spin = { lng: 0, lat: 0 };
      else moving = true;
    }

    this.draw();
    if (moving) this.request();
  };

  private rotate(lng: number, lat: number) {
    this.view.lng = turn(this.view.lng + lng);
    this.view.lat = clamp(this.view.lat + lat, -MAX_TILT, MAX_TILT);
  }

  private draw() {
    const { ctx, colors, width, height, radius, ratio, m, view } = this;
    if (!width || !height) return;
    const [sinLng, cosLng] = [Math.sin(view.lng * RAD), Math.cos(view.lng * RAD)];
    const [sinLat, cosLat] = [Math.sin(view.lat * RAD), Math.cos(view.lat * RAD)];
    m.set([cosLng, 0, -sinLng, -sinLat * sinLng, cosLat, -sinLat * cosLng, cosLat * sinLng, sinLat, cosLat * cosLng]);
    const [cx, cy] = [width / 2, height / 2];

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(cx, cy, radius * 0.96, cx, cy, radius * 1.14);
    glow.addColorStop(0, colors.glow);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const disc = new Path2D();
    disc.arc(cx, cy, radius, 0, Math.PI * 2);
    const sea = ctx.createRadialGradient(cx - radius * 0.35, cy - radius * 0.45, 0, cx, cy, radius * 1.15);
    sea.addColorStop(0, colors.high);
    sea.addColorStop(1, colors.low);
    ctx.fillStyle = sea;
    ctx.fill(disc);

    ctx.save();
    ctx.clip(disc);
    ctx.fillStyle = colors.land;
    ctx.beginPath();
    for (const place of WORLD.places.values()) this.trace(place);
    for (const { rings } of WORLD.unnamed) this.traceRings(rings);
    ctx.fill();
    this.fillPlace(this.hovered, colors.hover);
    this.fillPlace(this.selected, colors.selected);

    ctx.beginPath();
    for (const line of WORLD.borders) this.traceLine(line);
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = clamp(0.5 + view.zoom * 0.12, 0.6, 1.4);
    ctx.lineJoin = 'round';
    ctx.stroke();

    for (const place of WORLD.places.values()) {
      if (!place.dot) continue;
      const at = this.project(place);
      if (!at) continue;
      const active = place === this.selected || place === this.hovered;
      ctx.beginPath();
      ctx.arc(at.x, at.y, (active ? 4.5 : 2.4) * clamp(view.zoom, 1, 1.8), 0, Math.PI * 2);
      ctx.fillStyle = place === this.selected ? colors.selected : place === this.hovered ? colors.hover : colors.land;
      ctx.fill();
      ctx.stroke();
    }

    const shade = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.4, radius * 0.5, cx, cy, radius);
    shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, colors.shade);
    ctx.fillStyle = shade;
    ctx.fill(disc);
    ctx.restore();

    this.moveBadge();
  }

  private fillPlace(place: Place | null | undefined, color: string) {
    if (!place) return;
    this.ctx.beginPath();
    this.trace(place);
    this.ctx.fillStyle = color;
    this.ctx.fill();
  }

  private trace(place: Place) {
    for (const { rings } of place.shapes) this.traceRings(rings);
  }

  /** False when the line is entirely behind the globe or outside the canvas. */
  private visible({ center: [x, y, z], reach }: Outline): boolean {
    const { m, radius } = this;
    if (m[6]! * x + m[7]! * y + m[8]! * z < -Math.sin(Math.min(reach, Math.PI / 2))) return false;
    const spread = reach * radius;
    return (
      Math.abs(m[0]! * x + m[1]! * y + m[2]! * z) * radius - spread < this.width / 2 &&
      Math.abs(m[3]! * x + m[4]! * y + m[5]! * z) * radius - spread < this.height / 2
    );
  }

  private points({ fine, coarse }: Outline): Line {
    return this.radius * RAD * COARSE_STEP < 1.6 ? coarse : fine;
  }

  /**
   * Adds a shape to the current path. Points behind the globe are moved to its edge, which closes the shape along the
   * outline. That works because no single landmass reaches from the front of the globe to near its exact far side.
   * This runs for thousands of points in every frame, so it avoids creating arrays.
   */
  private traceRings(rings: Outline[]) {
    if (!this.visible(rings[0]!)) return;
    const { ctx, radius } = this;
    const cx = this.width / 2;
    const cy = this.height / 2;
    const m0 = this.m[0]!, m1 = this.m[1]!, m2 = this.m[2]!, m3 = this.m[3]!, m4 = this.m[4]!, m5 = this.m[5]!;
    const m6 = this.m[6]!, m7 = this.m[7]!, m8 = this.m[8]!;
    for (const outline of rings) {
      const ring = this.points(outline);
      // A shape that only just reaches past the edge would leave a sliver along it.
      let front = false;
      for (let i = 0; i < ring.length && !front; i += 3) front = m6 * ring[i]! + m7 * ring[i + 1]! + m8 * ring[i + 2]! > 0;
      if (!front) continue;
      let lastX = 0;
      let lastY = 0;
      let startX = 0;
      let startY = 0;
      for (let i = 0; i < ring.length; i += 3) {
        const x = ring[i]!, y = ring[i + 1]!, z = ring[i + 2]!;
        let px = m0 * x + m1 * y + m2 * z;
        let py = m3 * x + m4 * y + m5 * z;
        if (m6 * x + m7 * y + m8 * z < 0) {
          const length = Math.sqrt(px * px + py * py) || 1;
          px /= length;
          py /= length;
        }
        px = cx + px * radius;
        py = cy - py * radius;
        if (i === 0) {
          ctx.moveTo(px, py);
          startX = px;
          startY = py;
        } else if (Math.abs(px - lastX) + Math.abs(py - lastY) < 0.7) continue;
        else ctx.lineTo(px, py);
        lastX = px;
        lastY = py;
      }
      // Not closePath(): with hundreds of shapes in one path it makes Chrome about 30 times slower.
      ctx.lineTo(startX, startY);
    }
  }

  private traceLine(outline: Outline) {
    if (!this.visible(outline)) return;
    const { ctx, radius } = this;
    const line = this.points(outline);
    const cx = this.width / 2;
    const cy = this.height / 2;
    const m0 = this.m[0]!, m1 = this.m[1]!, m2 = this.m[2]!, m3 = this.m[3]!, m4 = this.m[4]!, m5 = this.m[5]!;
    const m6 = this.m[6]!, m7 = this.m[7]!, m8 = this.m[8]!;
    let drawing = false;
    for (let i = 0; i < line.length; i += 3) {
      const x = line[i]!, y = line[i + 1]!, z = line[i + 2]!;
      if (m6 * x + m7 * y + m8 * z < 0) {
        drawing = false;
        continue;
      }
      const px = cx + (m0 * x + m1 * y + m2 * z) * radius;
      const py = cy - (m3 * x + m4 * y + m5 * z) * radius;
      if (drawing) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
      drawing = true;
    }
  }

  private project({ lng, lat }: { lng: number; lat: number }) {
    const { m, radius } = this;
    const [x, y, z] = toVector(lng, lat);
    if (m[6]! * x + m[7]! * y + m[8]! * z <= 0.02) return null;
    return { x: this.width / 2 + (m[0]! * x + m[1]! * y + m[2]! * z) * radius, y: this.height / 2 - (m[3]! * x + m[4]! * y + m[5]! * z) * radius };
  }

  private moveBadge() {
    if (!this.badge) return;
    const at = this.selected && this.project(this.selected);
    this.badge.style.opacity = at ? '1' : '0';
    if (at) this.badge.style.transform = `translate(${at.x}px, ${at.y}px)`;
  }

  private placeUnder(px: number, py: number): Place | null {
    const { m, radius } = this;
    const a = (px - this.width / 2) / radius;
    const b = (this.height / 2 - py) / radius;
    const square = a * a + b * b;
    if (square >= 1) return null;
    const c = Math.sqrt(1 - square);
    const x = a * m[0]! + b * m[3]! + c * m[6]!;
    const y = a * m[1]! + b * m[4]! + c * m[7]!;
    const z = a * m[2]! + b * m[5]! + c * m[8]!;
    return placeAt(Math.atan2(x, z) / RAD, Math.asin(clamp(y, -1, 1)) / RAD, HIT_PIXELS / radius / RAD) ?? null;
  }

  private at(event: MouseEvent) {
    const box = this.canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  private hover(place: Place | null, x = 0, y = 0) {
    this.canvas.style.cursor = this.pointers.size ? 'grabbing' : place ? 'pointer' : 'grab';
    this.onHover(place, x, y);
    if (place !== this.hovered) {
      this.hovered = place;
      this.request();
    }
  }

  private down = (event: PointerEvent) => {
    this.canvas.setPointerCapture(event.pointerId);
    if (this.pointers.size === 0) this.travelled = 0;
    this.pointers.set(event.pointerId, this.at(event));
    this.stop();
    this.movedAt = event.timeStamp;
  };

  private move = (event: PointerEvent) => {
    const now = this.at(event);
    const before = this.pointers.get(event.pointerId);
    if (!before) {
      if (event.pointerType === 'mouse') this.hover(this.placeUnder(now.x, now.y), now.x, now.y);
      return;
    }
    const other = [...this.pointers].find(([id]) => id !== event.pointerId)?.[1];
    this.pointers.set(event.pointerId, now);
    const [dx, dy] = [now.x - before.x, now.y - before.y];
    this.travelled += Math.hypot(dx, dy);
    if (other) {
      const gap = Math.hypot(before.x - other.x, before.y - other.y);
      if (gap > 0) this.view.zoom = clamp((this.view.zoom * Math.hypot(now.x - other.x, now.y - other.y)) / gap, MIN_ZOOM, MAX_ZOOM);
    }
    if (this.travelled < CLICK_SLOP) return;
    this.hover(null);
    const perPixel = 1 / (this.radius * RAD) / this.pointers.size;
    const [lng, lat] = [-dx * perPixel, dy * perPixel];
    this.rotate(lng, lat);
    const elapsed = Math.max(1, event.timeStamp - this.movedAt);
    this.movedAt = event.timeStamp;
    const weight = other ? 0 : Math.min(1, elapsed / 40);
    this.spin = { lng: this.spin.lng * (1 - weight) + (lng / elapsed) * weight, lat: this.spin.lat * (1 - weight) + (lat / elapsed) * weight };
    this.request();
  };

  private up = (event: PointerEvent) => {
    if (!this.pointers.delete(event.pointerId)) return;
    const { x, y } = this.at(event);
    if (event.type === 'pointerup' && this.pointers.size === 0 && this.travelled < CLICK_SLOP) {
      this.spin = { lng: 0, lat: 0 };
      const place = this.placeUnder(x, y);
      if (place) this.onSelect(place.code);
    } else if (event.timeStamp - this.movedAt > 80 || reducedMotion()) {
      this.spin = { lng: 0, lat: 0 };
    }
    this.canvas.style.cursor = 'grab';
    this.request();
  };

  private leave = () => this.hover(null);

  private wheel = (event: WheelEvent) => {
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    this.zoomBy(Math.exp(-clamp(pixels, -150, 150) * (event.ctrlKey ? 0.01 : 0.002)));
  };
}

interface Props {
  counts: ReadonlyMap<string, number>;
  selected: string | null;
  theme: Theme;
  onSelect: (code: string) => void;
}

export default function Globe({ counts, selected, theme, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const badge = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    const made = new Engine(canvas.current!);
    engine.current = made;
    made.badge = badge.current;
    made.onHover = (place, x, y) => {
      setHovered(place?.code ?? null);
      if (tip.current) tip.current.style.transform = `translate(${x}px, ${y}px)`;
    };
    const observer = new ResizeObserver(([entry]) => {
      if (entry) made.resize(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(box.current!);
    return () => {
      observer.disconnect();
      made.destroy();
    };
  }, []);

  useEffect(() => engine.current!.setTheme(theme), [theme]);
  useEffect(() => {
    engine.current!.onSelect = onSelect;
  }, [onSelect]);

  const first = useRef(true);
  useEffect(() => {
    engine.current!.select(selected ? WORLD.places.get(selected) : undefined, !first.current);
    first.current = false;
  }, [selected]);

  const count = hovered ? (counts.get(hovered) ?? 0) : 0;

  return (
    <div
      className="globe"
      ref={box}
      onKeyDown={(event) => {
        const turns: Record<string, [number, number]> = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, 15], ArrowDown: [0, -15] };
        const by = turns[event.key];
        if (!by) return;
        event.preventDefault();
        engine.current?.turnBy(...by);
      }}
    >
      <canvas ref={canvas} tabIndex={0} role="img" aria-label="Globe. Use the arrow keys to turn it, or pick a country from the list." />
      <div className="badge" ref={badge} hidden={!selected}>
        {selected && (
          <div className="badge-body" key={selected}>
            <span className="badge-cap"><Cap /></span>
            <span className="badge-name">{countryName(selected)}</span>
          </div>
        )}
      </div>
      <div className="tip-anchor" ref={tip} aria-hidden="true">
        {hovered && hovered !== selected && (
          <div className="globe-tip">
            <strong>{countryName(hovered)}</strong>
            {count > 0 && <span>{count} scholarship{count === 1 ? '' : 's'}</span>}
          </div>
        )}
      </div>
      <div className="globe-controls" role="group" aria-label="Globe zoom">
        <button type="button" onClick={() => engine.current?.zoomBy(1.5)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => engine.current?.zoomBy(1 / 1.5)} aria-label="Zoom out">−</button>
      </div>
    </div>
  );
}
