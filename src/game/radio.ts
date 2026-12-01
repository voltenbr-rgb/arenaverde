// @ts-nocheck
// =====================================================================================
// Rádio da Central: falas com legenda em momentos-chave da missão.
//  • Se existir o arquivo public/voz/<chave>.mp3 (listado em public/voz/index.json), toca ele
//    com efeito de rádio (ex.: vozes geradas no ElevenLabs — veja docs/ROTEIRO_VOZES.md).
//  • Senão, usa a voz em português do próprio aparelho (síntese de voz do navegador).
//  • A legenda aparece sempre, mesmo sem som.
// =====================================================================================
import { Sound } from './audio';

export const LINES = {
  start_resgate: 'Bravo-1, aqui é a Central. Destrua os três ninhos e resgate o esquadrão ao norte.',
  start_mata: 'Bravo-1, mata fechada à frente. Cinco casas infestadas escondidas no mato. Derrube todas.',
  start_guarita: 'Central para Bravo-1. Nossos soldados estão presos na guarita, com a horda em volta da cerca. Vá até lá!',
  start_comboio: 'Bravo-1, o comboio vai partir. Três tanques até a base. Não deixe os zumbis chegarem perto.',
  start_noite: 'Noite sem lua, Bravo-1. Use o farol e procure o brilho verde das casas.',
  start_tempestade: 'Tempestade forte na área. O esquadrão está ilhado. Cuidado com a lama.',
  start_vila: 'A vila está sob ataque! Proteja o posto de rádio por quatro minutos.',
  start_posto: 'Bravo-1, o posto avançado no deserto pede socorro. A horda é grande. Boa sorte.',
  start_meianoite: 'Comboio da meia-noite em movimento. Visibilidade zero. Fique colado neles.',
  start_trem: 'Bravo-1, o trem blindado vai partir com os equipamentos do batalhão. Leve ele inteiro até o quartel.',
  trem_espera: 'O trem parou, Bravo-1. Fique perto dos vagões!',
  trem_vagao: 'Perdemos um vagão de equipamentos!',
  trem_perigo: 'A locomotiva está muito danificada! Tire esses zumbis de cima dela!',
  quartel_ataque: 'Aqui é o quartel! A horda está chegando com tudo. Precisamos de apoio!',
  trem_chegou: 'O trem chegou! Descarregando. Segurem o ataque final!',
  start_ninhomae: 'É agora, Bravo-1. A Casa-Mãe está à frente. Destrua tudo e acabe com essa praga.',
  alvo_1: 'Alvo destruído! Bom tiro, Bravo-1.',
  alvo_2: 'Mais uma no chão. Continue assim.',
  alvo_3: 'Ninho eliminado. Siga em frente.',
  ninhos_ok: 'Ninhos destruídos. Agora resgate o esquadrão!',
  resgatados: 'Esquadrão a bordo! Leve todos até a extração.',
  casas_ok: 'Casas destruídas. Agora limpe a horda em volta da guarita!',
  so_a_mae: 'Só falta a Casa-Mãe! Mande tudo nela!',
  blindagem: 'Bravo-1, blindagem crítica! Procure uma caixa de suprimentos.',
  horda: 'Atenção, horda se aproximando!',
  comboio_perda: 'Perdemos um tanque do comboio!',
  comboio_espera: 'O comboio parou, Bravo-1. Volte para a escolta!',
  posto_ataque: 'O posto de rádio está sendo atacado!',
  um_minuto: 'Falta um minuto! Aguente firme!',
  vitoria: 'Missão cumprida, Bravo-1. Excelente trabalho!',
};

const base = () => { try { return (import.meta.env && import.meta.env.BASE_URL) || '/'; } catch { return '/'; } };
const FILES = new Set(); const BUF = new Map(); let loaded = false;
export function radioOn() { try { return localStorage.getItem('radio') !== '0'; } catch { return true; } }
export function setRadioOn(on) { try { localStorage.setItem('radio', on ? '1' : '0'); } catch { /* */ } if (!on) stopVoice(); return on; }

// lista de arquivos de voz disponíveis (vazia até você colocar os do ElevenLabs)
export async function loadVoices() {
  if (loaded) return; loaded = true;
  try { const r = await fetch(base() + 'voz/index.json', { cache: 'no-cache' }); if (r.ok) for (const k of await r.json()) FILES.add(k); } catch { /* */ }
}
async function fileBuffer(key) {
  if (!FILES.has(key) || !Sound.ctx) return null;
  if (BUF.has(key)) return BUF.get(key);
  try { const r = await fetch(base() + 'voz/' + key + '.mp3'); const b = await Sound.ctx.decodeAudioData(await r.arrayBuffer()); BUF.set(key, b); return b; } catch { BUF.set(key, null); return null; }
}
let pick = null;
function ptVoice() {
  if (pick !== null) return pick;
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  const br = vs.filter((v) => /^pt[-_]BR/i.test(v.lang)), pt = vs.filter((v) => /^pt/i.test(v.lang));
  pick = br.find((v) => /google|daniel|antonio|male|masculin/i.test(v.name)) || br[0] || pt[0] || null;
  if (!vs.length) pick = null; // as vozes ainda não carregaram: tenta de novo na próxima
  return pick;
}
let cur = null;
export function stopVoice() { try { window.speechSynthesis && speechSynthesis.cancel(); } catch { /* */ } try { cur && cur.stop(); } catch { /* */ } cur = null; }
export function pauseVoice(p) { try { if (!window.speechSynthesis) return; p ? speechSynthesis.pause() : speechSynthesis.resume(); } catch { /* */ } }

// Fala a chave; devolve a duração estimada (para a legenda)
export function speak(key) {
  const text = LINES[key]; if (!text) return 0;
  const est = Math.max(2.6, text.length * 0.066 + 0.8);
  if (!radioOn() || Sound.muted || !Sound.ctx) return est;
  Sound.radioClick();
  fileBuffer(key).then((b) => {
    if (b) { // arquivo gravado: passa por filtro de rádio
      const c = Sound.ctx, s = c.createBufferSource(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), sh = c.createWaveShaper(), g = c.createGain();
      hp.type = 'highpass'; hp.frequency.value = 350; lp.type = 'lowpass'; lp.frequency.value = 3400;
      const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.2); } sh.curve = curve;
      g.gain.value = 0.9; s.buffer = b; s.connect(hp); hp.connect(sh); sh.connect(lp); lp.connect(g); g.connect(Sound.voiceBus || Sound.master); s.start(c.currentTime + 0.12);
      s.onended = () => Sound.radioClick(true); cur = s; return;
    }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const u = new SpeechSynthesisUtterance(text); u.lang = 'pt-BR'; const v = ptVoice(); if (v) u.voice = v;
    u.rate = 1.08; u.pitch = 0.78; u.volume = Sound.getVol().voice; u.onend = () => Sound.radioClick(true);
    try { speechSynthesis.cancel(); setTimeout(() => speechSynthesis.speak(u), 120); } catch { /* */ }
  });
  return est;
}
if (typeof window !== 'undefined' && window.speechSynthesis) { try { speechSynthesis.onvoiceschanged = () => { pick = null; }; } catch { /* */ } }

// ---------- métodos do jogo (misturados no Game)
const wrap = (g, text, maxW) => { const ws = text.split(' '), out = []; let c = ''; for (const w of ws) { const t = c ? c + ' ' + w : w; if (g.measureText(t).width > maxW && c) { out.push(c); c = w; } else c = t; } if (c) out.push(c); return out; };
export const Radio = {
  // pede uma fala (só o anfitrião/local decide; o convidado recebe pelo evento 'rd')
  say(key, delay = 0, once = true) {
    if (this.role === 'client' || this.versus || !LINES[key]) return;
    this.rSaid ||= new Set(); if (once && this.rSaid.has(key)) return; this.rSaid.add(key);
    (this.rQ ||= []).push({ key, at: this.t + delay });
  },
  radioTick() {
    const Q = this.rQ; if (!Q || !Q.length) return;
    if (this.radioMsg && this.t < this.radioMsg.until + 0.4) return; // espera a fala anterior terminar
    const i = Q.findIndex((q) => q.at <= this.t); if (i < 0) return;
    const { key } = Q.splice(i, 1)[0]; this.radioShow(key); this.e({ k: 'rd', key });
  },
  radioShow(key) { const d = speak(key); this.radioMsg = { text: LINES[key], until: this.t + d, t0: this.t }; },
  drawRadio(g) {
    const m = this.radioMsg; if (!m || this.t > m.until + 0.3) return;
    const vw = this.vw, vh = this.vh, a = Math.min(1, (this.t - m.t0) / 0.2, (m.until + 0.3 - this.t) / 0.3);
    const fs = this.touch ? 11 : 13, maxW = Math.min(this.touch ? 300 : 480, vw - 40);
    g.save(); g.globalAlpha = Math.max(0, a); g.font = `600 ${fs}px "Segoe UI", Roboto, Arial, sans-serif`;
    const lines = wrap(g, m.text, maxW - 54), h = 22 + lines.length * (fs + 4), w = maxW, x = vw / 2 - w / 2, y = this.touch ? 60 : vh - 132 - h;
    g.fillStyle = 'rgba(8,14,8,.86)'; g.strokeStyle = 'rgba(120,220,90,.8)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 8) : g.rect(x, y, w, h); g.fill(); g.stroke();
    // ícone de rádio com ondas
    const cx = x + 22, cy = y + h / 2; g.fillStyle = '#9be85a'; g.fillRect(cx - 7, cy - 6, 14, 12); g.fillRect(cx + 3, cy - 13, 2, 8);
    g.strokeStyle = '#9be85a'; g.lineWidth = 1.5; for (let i = 1; i <= 2; i++) { const p = (this.t * 2 + i * 0.5) % 1; g.globalAlpha = Math.max(0, a) * (1 - p); g.beginPath(); g.arc(cx + 10, cy - 12, 4 + p * 8, -1.2, 0.2); g.stroke(); }
    g.globalAlpha = Math.max(0, a); g.textAlign = 'left'; g.fillStyle = '#9be85a'; g.font = `800 9px "Segoe UI", Roboto, Arial, sans-serif`; g.fillText('CENTRAL', x + 44, y + 14);
    g.font = `600 ${fs}px "Segoe UI", Roboto, Arial, sans-serif`; g.fillStyle = '#f2f0e0'; lines.forEach((l, i) => g.fillText(l, x + 44, y + 16 + (i + 1) * (fs + 4)));
    g.restore();
  },
};
