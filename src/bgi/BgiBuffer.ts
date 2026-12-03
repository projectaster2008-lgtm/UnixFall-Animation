import { BGI_HEIGHT, BGI_PALETTE_RGB, BGI_WIDTH, BgiColor } from '../animation/timeline';
import { getGlyphRows } from './bgiFont';

export class BgiBuffer {
  public readonly width = BGI_WIDTH;
  public readonly height = BGI_HEIGHT;
  public readonly pixels: Uint8ClampedArray;
  private currentColor: BgiColor = BgiColor.WHITE;
  private fillColor: BgiColor = BgiColor.WHITE;

  constructor() {
    this.pixels = new Uint8ClampedArray(this.width * this.height * 4);
    this.cleardevice();
  }

  public setcolor(color: BgiColor): void {
    this.currentColor = color;
  }

  public setfillstyle(color: BgiColor): void {
    this.fillColor = color;
  }

  public cleardevice(bg: BgiColor = BgiColor.BLACK): void {
    const [r, g, b] = BGI_PALETTE_RGB[bg];
    const p = this.pixels;
    for (let i = 0; i < p.length; i += 4) {
      p[i] = r;
      p[i + 1] = g;
      p[i + 2] = b;
      p[i + 3] = 255;
    }
  }

  public putpixel(x: number, y: number, color: BgiColor = this.currentColor): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    const [r, g, b] = BGI_PALETTE_RGB[color];
    const idx = (iy * this.width + ix) * 4;
    this.pixels[idx] = r;
    this.pixels[idx + 1] = g;
    this.pixels[idx + 2] = b;
    this.pixels[idx + 3] = 255;
  }

  public line(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: BgiColor = this.currentColor
  ): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);

    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      this.putpixel(ix0, iy0, color);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  public bar(
    left: number,
    top: number,
    right: number,
    bottom: number,
    color: BgiColor = this.fillColor
  ): void {
    const l = Math.max(0, Math.round(Math.min(left, right)));
    const r = Math.min(this.width - 1, Math.round(Math.max(left, right)));
    const t = Math.max(0, Math.round(Math.min(top, bottom)));
    const b = Math.min(this.height - 1, Math.round(Math.max(top, bottom)));
    const [cr, cg, cb] = BGI_PALETTE_RGB[color];

    for (let y = t; y <= b; y++) {
      let idx = (y * this.width + l) * 4;
      for (let x = l; x <= r; x++) {
        this.pixels[idx] = cr;
        this.pixels[idx + 1] = cg;
        this.pixels[idx + 2] = cb;
        this.pixels[idx + 3] = 255;
        idx += 4;
      }
    }
  }

  public rectangle(
    left: number,
    top: number,
    right: number,
    bottom: number,
    color: BgiColor = this.currentColor
  ): void {
    this.line(left, top, right, top, color);
    this.line(right, top, right, bottom, color);
    this.line(right, bottom, left, bottom, color);
    this.line(left, bottom, left, top, color);
  }

  public circle(
    cx: number,
    cy: number,
    radius: number,
    color: BgiColor = this.currentColor
  ): void {
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const r = Math.round(radius);
    if (r <= 0) {
      if (r === 0) this.putpixel(icx, icy, color);
      return;
    }
    let x = r;
    let y = 0;
    let err = 1 - x;

    while (x >= y) {
      this.putpixel(icx + x, icy + y, color);
      this.putpixel(icx + y, icy + x, color);
      this.putpixel(icx - y, icy + x, color);
      this.putpixel(icx - x, icy + y, color);
      this.putpixel(icx - x, icy - y, color);
      this.putpixel(icx - y, icy - x, color);
      this.putpixel(icx + y, icy - x, color);
      this.putpixel(icx + x, icy - y, color);
      y++;
      if (err < 0) {
        err += 2 * y + 1;
      } else {
        x--;
        err += 2 * (y - x + 1);
      }
    }
  }

  public arc(
    cx: number,
    cy: number,
    startAngleDeg: number,
    endAngleDeg: number,
    radius: number,
    color: BgiColor = this.currentColor
  ): void {
    const r = Math.round(radius);
    if (r <= 0) return;
    const steps = Math.max(16, Math.round(r * 2.5));
    const startRad = (startAngleDeg * Math.PI) / 180;
    const endRad = (endAngleDeg * Math.PI) / 180;
    for (let i = 0; i <= steps; i++) {
      const a = startRad + ((endRad - startRad) * i) / steps;
      const x = cx + Math.cos(a) * r;
      const y = cy - Math.sin(a) * r;
      this.putpixel(x, y, color);
    }
  }

  public fillellipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    fillCol: BgiColor = this.fillColor,
    borderCol: BgiColor = this.currentColor
  ): void {
    const irx = Math.max(1, Math.round(rx));
    const iry = Math.max(1, Math.round(ry));
    const icx = Math.round(cx);
    const icy = Math.round(cy);

    for (let dy = -iry; dy <= iry; dy++) {
      const ratio = dy / iry;
      const span = Math.round(irx * Math.sqrt(Math.max(0, 1 - ratio * ratio)));
      this.line(icx - span, icy + dy, icx + span, icy + dy, fillCol);
    }
    // Crisp ellipse outline
    const steps = Math.max(24, (irx + iry) * 2);
    for (let i = 0; i < steps; i++) {
      const a = (i * Math.PI * 2) / steps;
      this.putpixel(icx + Math.cos(a) * irx, icy + Math.sin(a) * iry, borderCol);
    }
  }

  public fillpoly(
    points: readonly number[],
    fillCol: BgiColor = this.fillColor,
    borderCol: BgiColor = this.currentColor
  ): void {
    const n = Math.floor(points.length / 2);
    if (n < 3) return;

    let minY = this.height - 1;
    let maxY = 0;
    for (let i = 0; i < n; i++) {
      const py = Math.round(points[i * 2 + 1]);
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    minY = Math.max(0, minY);
    maxY = Math.min(this.height - 1, maxY);

    for (let y = minY; y <= maxY; y++) {
      const intersections: number[] = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const x0 = points[i * 2];
        const y0 = points[i * 2 + 1];
        const x1 = points[j * 2];
        const y1 = points[j * 2 + 1];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          const x = x0 + ((y - y0) * (x1 - x0)) / (y1 - y0);
          intersections.push(x);
        }
      }
      intersections.sort((a, b) => a - b);
      for (let k = 0; k + 1 < intersections.length; k += 2) {
        this.line(intersections[k], y, intersections[k + 1], y, fillCol);
      }
    }

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.line(points[i * 2], points[i * 2 + 1], points[j * 2], points[j * 2 + 1], borderCol);
    }
  }

  public outtextxy(
    x: number,
    y: number,
    text: string,
    color: BgiColor = this.currentColor,
    scale: number = 1
  ): void {
    const s = Math.max(1, Math.round(scale));
    let cursorX = Math.round(x);
    const startY = Math.round(y);
    for (let i = 0; i < text.length; i++) {
      const rows = getGlyphRows(text[i]);
      for (let row = 0; row < 8; row++) {
        const bits = rows[row];
        for (let col = 0; col < 8; col++) {
          if ((bits & (1 << (7 - col))) !== 0) {
            if (s === 1) {
              this.putpixel(cursorX + col, startY + row, color);
            } else {
              this.bar(
                cursorX + col * s,
                startY + row * s,
                cursorX + col * s + s - 1,
                startY + row * s + s - 1,
                color
              );
            }
          }
        }
      }
      cursorX += 8 * s;
    }
  }
}
