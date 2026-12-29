/* Vault site interactions: copy, tabs, steppers, sound, plasma, architecture map. */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Sound: opt-in, original low heartbeat + mechanical latch cues ---------- */

const SOUND_KEY = "vault:sound";
let soundEnabled = false;
try {
  if (window.localStorage.getItem(SOUND_KEY) === "1") soundEnabled = true;
} catch {
  soundEnabled = false;
}

let audioCtx: AudioContext | null = null;

function ensureCtx(): AudioContext | null {
  if (audioCtx) return audioCtx;
  if (typeof window.AudioContext === "undefined") return null;
  try {
    audioCtx = new AudioContext();
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}

type CueKind = "tap" | "copy" | "toggle" | "step" | "reveal" | "heartbeat";

function tone(
  ctx: AudioContext,
  dest: AudioNode,
  start: number,
  from: number,
  to: number,
  duration: number,
  type: OscillatorType,
  peak: number,
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.012, duration / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function clickNoise(ctx: AudioContext, dest: AudioNode, start: number, peak: number) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.035));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1900;
  filter.Q.value = 1.2;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.035);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(start);
}

function heartbeat(ctx: AudioContext, dest: AudioNode, now: number) {
  tone(ctx, dest, now, 74, 46, 0.17, "sine", 0.16);
  tone(ctx, dest, now + 0.02, 148, 92, 0.1, "triangle", 0.035);
  tone(ctx, dest, now + 0.24, 66, 42, 0.2, "sine", 0.11);
}

function playCue(kind: CueKind) {
  if (!soundEnabled || reduceMotion.matches) return;
  const ctx = ensureCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }
  const bus = ctx.createGain();
  bus.gain.value = 0.22;
  bus.connect(ctx.destination);
  const now = ctx.currentTime + 0.01;
  if (kind === "heartbeat") {
    heartbeat(ctx, bus, now);
    return;
  }
  if (kind === "tap") {
    clickNoise(ctx, bus, now, 0.12);
    tone(ctx, bus, now, 210, 150, 0.045, "triangle", 0.06);
  } else if (kind === "copy") {
    clickNoise(ctx, bus, now, 0.07);
    tone(ctx, bus, now + 0.015, 640, 660, 0.07, "sine", 0.055);
    tone(ctx, bus, now + 0.085, 860, 880, 0.1, "sine", 0.045);
  } else if (kind === "toggle") {
    tone(ctx, bus, now, 130, 86, 0.09, "triangle", 0.09);
    clickNoise(ctx, bus, now + 0.02, 0.1);
  } else if (kind === "step") {
    clickNoise(ctx, bus, now, 0.08);
    tone(ctx, bus, now, 330, 310, 0.05, "triangle", 0.045);
  } else if (kind === "reveal") {
    tone(ctx, bus, now, 420, 760, 0.16, "sine", 0.05);
    clickNoise(ctx, bus, now + 0.12, 0.05);
  }
}

function syncSoundUi() {
  document.querySelectorAll<HTMLButtonElement>("[data-sound-toggle]").forEach((button) => {
    button.setAttribute("aria-pressed", String(soundEnabled));
    const label = button.querySelector<HTMLElement>("[data-sound-label]");
    if (label) label.textContent = soundEnabled ? "Sound on" : "Sound off";
    button.setAttribute("aria-label", soundEnabled ? "Turn interface sound off" : "Turn interface sound on");
  });
  document.documentElement.dataset.sound = soundEnabled ? "on" : "off";
}

syncSoundUi();
document.querySelectorAll<HTMLButtonElement>("[data-sound-toggle]").forEach((button) => {
  button.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    try {
      window.localStorage.setItem(SOUND_KEY, soundEnabled ? "1" : "0");
    } catch {
      /* storage can be unavailable in private browsing */
    }
    if (soundEnabled) {
      const ctx = ensureCtx();
      if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    }
    syncSoundUi();
    if (soundEnabled) {
      playCue("toggle");
      window.setTimeout(() => playCue("heartbeat"), 120);
    }
  });
});

window.addEventListener("pointerdown", () => {
  if (!soundEnabled) return;
  const ctx = ensureCtx();
  if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
}, { passive: true });

/* ---------- Copy buttons ---------- */

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

document.querySelectorAll<HTMLElement>("[data-copy]").forEach((trigger) => {
  trigger.addEventListener("click", async () => {
    let text = trigger.dataset.copy ?? "";
    const targetSelector = trigger.dataset.copyTarget;
    if (targetSelector) {
      const target = document.querySelector(targetSelector);
      if (target) text = target.textContent ?? text;
    }
    const ok = await copyText(text.trim());
    if (!ok) return;
    const label = trigger.querySelector<HTMLElement>("[data-copy-label]");
    if (label && !label.dataset.original) label.dataset.original = label.textContent ?? "Copy";
    if (label) label.textContent = "Copied!";
    trigger.classList.add("is-copied");
    playCue("copy");
    window.setTimeout(() => {
      if (label) label.textContent = label.dataset.original ?? "Copy";
      trigger.classList.remove("is-copied");
    }, 1600);
  });
});

/* ---------- Generic tabs ---------- */

function activateTab(tab: HTMLButtonElement, moveFocus: boolean) {
  const group = tab.closest<HTMLElement>("[data-tab-group]");
  if (!group) return;
  const tabs = Array.from(group.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const panels = tabs
    .map((item) => document.getElementById(item.getAttribute('aria-controls') ?? ''))
    .filter((panel): panel is HTMLElement => panel instanceof HTMLElement);
  tabs.forEach((item) => {
    const selected = item === tab;
    item.setAttribute("aria-selected", String(selected));
    item.tabIndex = selected ? 0 : -1;
  });
  panels.forEach((panel) => {
    panel.hidden = panel.id !== tab.getAttribute("aria-controls");
  });
  if (moveFocus) tab.focus();
}

document.querySelectorAll<HTMLElement>("[data-tab-group]").forEach((group) => {
  const tabs = Array.from(group.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      activateTab(tab, false);
      playCue("tap");
    });
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "Home" && event.key !== "End") return;
      event.preventDefault();
      const nextIndex =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? tabs.length - 1
            : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      const next = tabs[nextIndex];
      if (next) activateTab(next, true);
    });
  });
});

/* ---------- Sealing stepper ---------- */

document.querySelectorAll<HTMLElement>("[data-seal]").forEach((root) => {
  const stages = Array.from(root.querySelectorAll<HTMLElement>("[data-seal-step]"));
  const dots = Array.from(root.querySelectorAll<HTMLElement>("[data-seal-dot]"));
  const count = root.querySelector<HTMLElement>("[data-seal-count]");
  const prev = root.querySelector<HTMLButtonElement>("[data-seal-prev]");
  const next = root.querySelector<HTMLButtonElement>("[data-seal-next]");
  if (!stages.length) return;
  let index = 0;

  const render = () => {
    stages.forEach((stage, i) => {
      stage.hidden = i !== index;
    });
    dots.forEach((dot, i) => {
      dot.classList.toggle("is-on", i <= index);
      dot.classList.toggle("is-current", i === index);
      if (i === index) dot.setAttribute("aria-current", "step");
      else dot.removeAttribute("aria-current");
    });
    if (count) count.textContent = `${String(index + 1).padStart(2, "0")} / ${String(stages.length).padStart(2, "0")}`;
    if (prev) prev.disabled = index === 0;
    if (next) next.disabled = index === stages.length - 1;
  };

  const go = (nextIndex: number) => {
    const bounded = Math.max(0, Math.min(stages.length - 1, nextIndex));
    if (bounded === index) return;
    index = bounded;
    render();
    playCue("step");
  };

  prev?.addEventListener("click", () => go(index - 1));
  next?.addEventListener("click", () => go(index + 1));
  dots.forEach((dot, i) => {
    dot.addEventListener("click", () => go(i));
  });
  render();
});

/* ---------- Terminal film ---------- */

document.querySelectorAll<HTMLElement>("[data-film]").forEach((root) => {
  const steps = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-film-step]"));
  const scenes = Array.from(root.querySelectorAll<HTMLElement>("[data-film-scene]"));
  const prev = root.querySelector<HTMLButtonElement>("[data-film-prev]");
  const next = root.querySelector<HTMLButtonElement>("[data-film-next]");
  const reveal = root.querySelector<HTMLButtonElement>("[data-reveal-toggle]");
  if (!steps.length || !scenes.length) return;
  let index = 0;

  const render = () => {
    steps.forEach((step, i) => {
      if (i === index) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
    });
    scenes.forEach((scene, i) => {
      scene.hidden = i !== index;
    });
    if (prev) prev.disabled = index === 0;
    if (next) next.disabled = index === steps.length - 1;
  };

  const go = (nextIndex: number) => {
    const bounded = Math.max(0, Math.min(steps.length - 1, nextIndex));
    if (bounded === index) return;
    index = bounded;
    render();
    playCue("step");
  };

  steps.forEach((step, i) => {
    step.addEventListener("click", () => go(i));
  });
  prev?.addEventListener("click", () => go(index - 1));
  next?.addEventListener("click", () => go(index + 1));
  reveal?.addEventListener("click", () => {
    const terminal = root.querySelector<HTMLElement>(".terminal");
    if (!terminal) return;
    const shown = terminal.classList.toggle("revealed");
    reveal.setAttribute("aria-pressed", String(shown));
    const label = reveal.querySelector<HTMLElement>("[data-reveal-label]");
    if (label) label.textContent = shown ? "Mask value" : "Reveal value";
    playCue("reveal");
  });
  render();

  const terminal = root.querySelector<HTMLElement>(".terminal");
  const body = root.querySelector<HTMLElement>(".term-body");
  const reserveHeight = () => {
    if (!terminal || !body) return;
    if (window.matchMedia("(max-width: 760px)").matches) {
      root.style.removeProperty("--film-row-h");
      return;
    }
    const active = scenes.find((scene) => !scene.hidden);
    if (!active) return;
    const probe = body.cloneNode(true) as HTMLElement;
    probe.classList.add("term-body-probe");
    const probeScenes = Array.from(probe.querySelectorAll<HTMLElement>("[data-film-scene]"));
    probeScenes.forEach((scene) => scene.removeAttribute("hidden"));
    probe.style.width = `${body.getBoundingClientRect().width}px`;
    terminal.appendChild(probe);
    const maxScene = Math.max(...probeScenes.map((scene) => scene.getBoundingClientRect().height));
    probe.remove();
    const chrome = terminal.getBoundingClientRect().height - active.getBoundingClientRect().height;
    root.style.setProperty("--film-row-h", `${Math.ceil(maxScene + chrome)}px`);
  };

  reserveHeight();
  window.addEventListener("resize", reserveHeight);
  if (document.fonts?.ready) void document.fonts.ready.then(reserveHeight);
});

/* ---------- Architecture map ---------- */

document.querySelectorAll<HTMLElement>("[data-arch]").forEach((root) => {
  const nodes = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-arch-node]"));
  const kind = root.querySelector<HTMLElement>("[data-arch-kind]");
  const name = root.querySelector<HTMLElement>("[data-arch-name]");
  const desc = root.querySelector<HTMLElement>("[data-arch-desc]");
  const caps = root.querySelector<HTMLElement>("[data-arch-caps]");
  const doc = root.querySelector<HTMLAnchorElement>("[data-arch-doc]");
  if (!nodes.length) return;

  const select = (node: HTMLButtonElement) => {
    nodes.forEach((item) => item.setAttribute("aria-pressed", String(item === node)));
    if (kind) kind.textContent = node.dataset.kind ?? "Package";
    if (name) name.textContent = node.dataset.name ?? "";
    if (desc) desc.textContent = node.dataset.desc ?? "";
    if (caps) caps.textContent = node.dataset.caps ?? "";
    if (doc) doc.href = node.dataset.doc ?? "/docs/internals/architecture";
  };

  nodes.forEach((node) => {
    node.addEventListener("click", () => {
      select(node);
      playCue("tap");
    });
  });
  const first = nodes.find((node) => node.getAttribute("aria-pressed") === "true") ?? nodes[0];
  if (first) select(first);
});

/* ---------- Hero replay ---------- */

document.querySelectorAll<HTMLButtonElement>("[data-replay-drop]").forEach((button) => {
  button.addEventListener("click", () => {
    const art = button.closest<HTMLElement>(".hero-art");
    if (!art) return;
    art.classList.remove("is-replay");
    void art.offsetWidth;
    art.classList.add("is-replay");
    playCue("toggle");
    window.setTimeout(() => playCue("heartbeat"), 150);
  });
});

/* ---------- Plasma field: low-density red cells drifting behind the hero ---------- */

type Cell = {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  phase: number;
  alpha: number;
};

function mountPlasma(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let width = 0;
  let height = 0;
  let cells: Cell[] = [];
  let raf = 0;
  let visible = true;
  let pageVisible = !document.hidden;
  let last = 0;

  const seed = () => {
    const count = Math.max(10, Math.min(34, Math.round((width * height) / 36000)));
    cells = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 4 + Math.random() * 13,
      vx: (Math.random() - 0.5) * 0.14,
      vy: -0.04 - Math.random() * 0.14,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.004,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.1 + Math.random() * 0.22,
    }));
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    draw(0);
  };

  const draw = (dt: number) => {
    ctx.clearRect(0, 0, width, height);
    for (const cell of cells) {
      cell.x += cell.vx * dt;
      cell.y += cell.vy * dt;
      cell.rot += cell.vr * dt;
      cell.phase += dt * 0.0008;
      if (cell.y < -30) {
        cell.y = height + 30;
        cell.x = Math.random() * width;
      }
      if (cell.x < -30) cell.x = width + 30;
      if (cell.x > width + 30) cell.x = -30;

      const squeeze = 1 + Math.sin(cell.phase) * 0.06;
      ctx.save();
      ctx.translate(cell.x, cell.y);
      ctx.rotate(cell.rot);
      ctx.scale(1, squeeze);
      const gradient = ctx.createRadialGradient(0, 0, cell.radius * 0.12, 0, 0, cell.radius);
      gradient.addColorStop(0, `rgba(220, 31, 58, ${cell.alpha * 0.35})`);
      gradient.addColorStop(0.55, `rgba(220, 31, 58, ${cell.alpha})`);
      gradient.addColorStop(1, `rgba(255, 66, 88, ${cell.alpha * 0.5})`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(0, 0, cell.radius, cell.radius * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      // Biconcave centre dimple.
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.ellipse(0, 0, cell.radius * 0.46, cell.radius * 0.24, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(9, 10, 11, 0.5)";
      ctx.fill();
      ctx.restore();
    }
  };

  const loop = (now: number) => {
    if (!visible || !pageVisible) return;
    const dt = Math.min(48, now - (last || now));
    last = now;
    draw(dt);
    raf = window.requestAnimationFrame(loop);
  };

  const start = () => {
    if (reduceMotion.matches) {
      draw(0);
      return;
    }
    if (!raf && visible && pageVisible) {
      last = 0;
      raf = window.requestAnimationFrame(loop);
    }
  };

  const stop = () => {
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  resize();
  window.addEventListener("resize", resize, { passive: true });
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
  }
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) start();
      else stop();
    });
    io.observe(canvas);
  }
  document.addEventListener("visibilitychange", () => {
    pageVisible = !document.hidden;
    if (pageVisible) start();
    else stop();
  });
  reduceMotion.addEventListener("change", () => {
    stop();
    start();
  });
  start();
}

document.querySelectorAll<HTMLCanvasElement>("[data-plasma]").forEach(mountPlasma);
