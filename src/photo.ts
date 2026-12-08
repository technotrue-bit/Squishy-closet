// Photo mode: a camera button takes a picture of the place and your squishies, with every button left out (they
// are page elements, not part of the 3D picture). The photo shows in a little instant-photo frame. Nothing is
// shared or sent: on the web a grown-up can press Save; in the app they can hold the picture to keep it in Photos.

export interface PhotoHooks {
  /** Draws one frame and returns it as an image (a data URL), or null if the picture can't be read. */
  snap(): string | null;
  shutter(): void;
  /** True while a card, sheet or the photo itself covers the game. */
  covered(on: boolean): void;
  inApp: boolean;
}

const CSS = `
.photo-btn { position: fixed; z-index: 3; top: calc(env(safe-area-inset-top) + 70px); right: calc(env(safe-area-inset-right) + 12px);
  width: 50px; height: 50px; border-radius: 25px; border: 0; background: rgba(255,255,255,0.8); box-shadow: 0 3px 0 rgba(200,110,150,0.35);
  font-size: 24px; display: grid; place-items: center; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.photo-btn[hidden] { display: none; }
.photo-flash { position: fixed; inset: 0; z-index: 60; background: #fff; opacity: 0; pointer-events: none; transition: opacity .35s ease-out; }
.photo-view { position: fixed; inset: 0; z-index: 61; display: grid; place-items: center; background: rgba(90,42,74,0.45); }
.photo-view .card { background: #fffdf8; padding: 12px 12px 18px; border-radius: 10px; box-shadow: 0 10px 30px rgba(0,0,0,.25);
  transform: rotate(-2deg); max-width: 82vw; text-align: center; font-family: ui-rounded, "SF Pro Rounded", system-ui, sans-serif; color: #5a2a4a; }
.photo-view img { display: block; max-width: 100%; max-height: 62vh; border-radius: 4px; -webkit-touch-callout: default; }
.photo-view .hint { margin-top: 10px; font-size: 15px; }
.photo-view .row { display: flex; gap: 10px; justify-content: center; margin-top: 10px; }
.photo-view button, .photo-view a { font: inherit; font-size: 17px; border: 0; border-radius: 22px; padding: 10px 18px; background: #ff7aa8; color: #fff; text-decoration: none; cursor: pointer; }
.photo-view .close { background: #f1dbe6; color: #5a2a4a; }
@media (prefers-reduced-motion: reduce) { .photo-flash { transition: none; } .photo-view .card { transform: none; } }
`;

export class PhotoMode {
  readonly button: HTMLButtonElement;
  private view: HTMLDivElement | null = null;

  constructor(private hooks: PhotoHooks) {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    this.button = document.createElement("button");
    this.button.className = "photo-btn";
    this.button.setAttribute("aria-label", "Take a photo");
    this.button.textContent = "📷";
    this.button.hidden = true;
    this.button.addEventListener("click", () => this.take());
    document.body.appendChild(this.button);
  }

  /** Shows the button only where a photo makes sense (the closet, nothing open). */
  show(on: boolean): void {
    if (this.button.hidden === !on) return;
    this.button.hidden = !on;
  }

  get open(): boolean {
    return this.view !== null;
  }

  take(): void {
    if (this.view) return;
    const url = this.hooks.snap();
    if (!url) return;
    this.hooks.shutter();
    const flash = document.createElement("div");
    flash.className = "photo-flash";
    document.body.appendChild(flash);
    flash.style.opacity = "0.9";
    requestAnimationFrame(() => (flash.style.opacity = "0"));
    setTimeout(() => flash.remove(), 400);
    this.hooks.covered(true);
    const v = document.createElement("div");
    v.className = "photo-view";
    v.innerHTML = `<div class="card" role="dialog" aria-label="Your photo">
      <img alt="Your photo" />
      <div class="hint">${this.hooks.inApp ? "Grown-ups: hold the picture to save it" : "What a lovely picture!"}</div>
      <div class="row">${this.hooks.inApp ? "" : `<a class="save" download="aurora-photo.jpg">Save</a>`}<button class="close">Done</button></div>
    </div>`;
    v.querySelector("img")!.src = url;
    const save = v.querySelector<HTMLAnchorElement>(".save");
    if (save) save.href = url;
    v.querySelector(".close")!.addEventListener("click", () => this.close());
    v.addEventListener("click", (e) => e.target === v && this.close());
    document.body.appendChild(v);
    this.view = v;
  }

  close(): void {
    this.view?.remove();
    this.view = null;
    this.hooks.covered(false);
  }
}
