import './style.css';

const root = document.documentElement;
const topo = document.querySelector<HTMLElement>('.topo');
const clamp = (v: number) => Math.min(1, Math.max(0, v));

// Frase: cada palavra vira um <span> para acender conforme a rolagem.
document.querySelectorAll<HTMLElement>('[data-words]').forEach((el) => {
  const words = (el.textContent ?? '').trim().split(/\s+/);
  el.textContent = '';
  words.forEach((w, i) => {
    const s = document.createElement('span');
    s.className = i === words.length - 1 ? 'w ultima' : 'w';
    s.textContent = w;
    el.append(s, i < words.length - 1 ? ' ' : '');
  });
});

type Scene = { el: HTMLElement; update: (p: number) => void; prepare?: () => void };
const scenes: Scene[] = [];

function scene(el: HTMLElement | null, update: Scene['update'], prepare?: Scene['prepare']) {
  if (el) scenes.push({ el, update, prepare });
}

// Vídeo criado sob demanda: um <video> no HTML pesa no carregamento mesmo com preload="none".
function videoDe(fig: HTMLElement, controles: boolean): HTMLVideoElement {
  const atual = fig.querySelector('video');
  if (atual) return atual;
  const img = fig.querySelector('img');
  const v = document.createElement('video');
  Object.assign(v, { muted: true, loop: !controles, playsInline: true, controls: controles, preload: controles ? 'none' : 'auto' });
  v.setAttribute('aria-label', img?.alt ?? '');
  if (img) v.poster = img.currentSrc || img.src;
  v.src = fig.dataset.video ?? '';
  fig.append(v);
  return v;
}

// Sem animação (reduced-motion): o vídeo aparece com controles e não toca sozinho.
if (!root.classList.contains('motion')) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { videoDe(e.target as HTMLElement, true); io.unobserve(e.target); }
  }), { rootMargin: '300px' });
  document.querySelectorAll<HTMLElement>('[data-video]').forEach((f) => io.observe(f));
}

if (root.classList.contains('motion')) {
  // Noivas: um capítulo ativo por vez, barra de progresso por capítulo.
  const cap = document.querySelector<HTMLElement>('[data-scene="capitulos"]');
  if (cap) {
    const chapters = [...cap.querySelectorAll<HTMLElement>('.capitulo')];
    const bars = [...cap.querySelectorAll<HTMLElement>('.capitulos__barra span')];
    let active = -1;
    scene(cap, (p) => {
      const f = p * chapters.length;
      const idx = Math.min(chapters.length - 1, Math.floor(f));
      if (idx !== active) {
        chapters.forEach((c, i) => c.classList.toggle('ativo', i === idx));
        // vídeo só é criado e toca quando o capítulo dele está na tela
        chapters.forEach((c, i) => {
          const fig = c.querySelector<HTMLElement>('[data-video]');
          if (!fig) return;
          if (i === idx) videoDe(fig, false).play().catch(() => {});
          else fig.querySelector('video')?.pause();
        });
        active = idx;
      }
      bars.forEach((b, i) => b.style.setProperty('--f', clamp(f - i).toFixed(3)));
    });
  }

  // Frase: palavras acendem em ordem e terminam um pouco antes do fim da cena.
  const frase = document.querySelector<HTMLElement>('[data-scene="palavras"]');
  if (frase) {
    const words = [...frase.querySelectorAll<HTMLElement>('.w')];
    scene(frase, (p) => {
      const lit = Math.round(clamp(p * 1.2) * words.length);
      words.forEach((w, i) => w.classList.toggle('on', i < lit));
    });
  }

  // Serviços: texto troca no lugar com desfoque; a foto seguinte nasce de dentro da atual.
  const grade = document.querySelector<HTMLElement>('[data-scene="servicos"] .servicos__grade');
  if (grade) {
    const items = [...grade.querySelectorAll<HTMLElement>('.servico')];
    const imgs = [...grade.querySelectorAll<HTMLElement>('.servicos__vitrine img')];
    const steps = Math.max(1, items.length - 1);
    scene(grade, (p) => {
      const f = p * steps;
      items.forEach((it, i) => {
        const d = Math.abs(f - i);
        it.style.setProperty('--t', clamp((d - 0.25) / 0.25).toFixed(3));
        it.classList.toggle('ativo', d < 0.5);
      });
      // entrada da foto i acontece entre f = i - 0.6 e f = i - 0.1
      const enter = imgs.map((_, i) => (i ? clamp((f - (i - 0.6)) / 0.5) : 1));
      imgs.forEach((img, i) => {
        if (i) img.style.setProperty('--r', enter[i].toFixed(3));
        img.style.setProperty('--z', (enter[i + 1] ?? 0).toFixed(3));
      });
    });
  }

  // Galeria: rolagem vertical vira trilho horizontal; a altura da seção cobre a distância.
  const gal = document.querySelector<HTMLElement>('[data-scene="trilho"]');
  const trilho = gal?.querySelector<HTMLElement>('.galeria__trilho');
  if (gal && trilho) {
    let dist = 0;
    scene(
      gal,
      (p) => trilho.style.setProperty('--x', `${(-p * dist).toFixed(1)}px`),
      () => {
        dist = Math.max(0, trilho.scrollWidth - window.innerWidth);
        gal.style.height = `${window.innerHeight + dist}px`;
      },
    );
  }
}

const measure = () => scenes.forEach((s) => s.prepare?.());

let ticking = false;
function frame() {
  ticking = false;
  // Posição lida a cada quadro: fontes e imagens que chegam depois mudam alturas acima da cena.
  // Todas as leituras antes das escritas, para não forçar reflow.
  const vh = window.innerHeight;
  const y = window.scrollY;
  const progress = scenes.map((s) => {
    const r = s.el.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - vh));
  });
  topo?.classList.toggle('rolou', y > 40);
  scenes.forEach((s, i) => s.update(progress[i]));
}
const request = () => {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(frame);
  }
};

window.addEventListener('scroll', request, { passive: true });
window.addEventListener('resize', () => {
  measure();
  request();
});
window.addEventListener('load', () => {
  measure();
  request();
});
measure();
frame();
