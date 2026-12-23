// HUD panels: lap, position, live standings with gaps, item slot, speed
// and the drift-charge meter. Every panel has a solid backing.
import { ITEM_DEFS } from './items-comeback.js';
import { racePosition, sortedByProgress } from './kart-physics.js';

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

export function formatRaceTime(seconds) {
  if (seconds === null || seconds === undefined) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export class Hud {
  constructor() {
    this.el = {};
    for (const id of ['lap-value', 'pos-value', 'time-value', 'standings-list', 'item-icon',
      'item-name', 'speed-value', 'drift-fill', 'banner', 'title-panel', 'start-button',
      'results-panel', 'results-title', 'results-list']) {
      this.el[id] = document.getElementById(id);
    }
    this.bannerUntil = 0;
  }

  showBanner(text, seconds, now) {
    this.el.banner.textContent = text;
    this.bannerUntil = now + seconds;
  }

  update(state, now) {
    const { karts, player, raceTime, phase } = state;
    this.el['lap-value'].textContent = `${player.lap}/3`;
    this.el['pos-value'].textContent = ORDINALS[racePosition(karts, player) - 1];
    this.el['time-value'].textContent = formatRaceTime(raceTime);
    const leader = sortedByProgress(karts)[0];
    this.el['standings-list'].innerHTML = sortedByProgress(karts).map((kart, i) => {
      const gap = i === 0 ? 'LEADER' : `-${Math.max(0, (leader.progress - kart.progress) / 58).toFixed(1)}s`;
      const cls = kart.isPlayer ? ' class="me"' : '';
      return `<li${cls}><span>${i + 1}</span><span class="chip" style="background:${kart.body}"></span><span>${kart.name}</span><span class="gap">${kart.finished ? 'FIN' : gap}</span></li>`;
    }).join('');
    if (player.item) {
      this.el['item-icon'].textContent = ITEM_DEFS[player.item].icon;
      this.el['item-name'].textContent = ITEM_DEFS[player.item].name;
    } else {
      this.el['item-icon'].textContent = '?';
      this.el['item-name'].textContent = 'NO ITEM';
    }
    this.el['speed-value'].textContent = String(Math.round(player.speed * 2.4));
    this.el['drift-fill'].style.width = `${Math.min(100, (player.driftCharge / 1.6) * 100)}%`;
    if (now > this.bannerUntil && phase !== 'countdown') this.el.banner.textContent = '';
  }

  showResults(karts, player) {
    const order = sortedByProgress(karts);
    const place = order.indexOf(player) + 1;
    this.el['results-title'].textContent = place === 1 ? 'YOU WIN!' : `FINISH ${ORDINALS[place - 1]}`;
    this.el['results-list'].innerHTML = order.map((kart, i) =>
      `<li${kart.isPlayer ? ' class="me"' : ''}><span>${i + 1}.</span><span class="chip" style="background:${kart.body}"></span><span>${kart.name}</span><span class="rtime">${formatRaceTime(kart.finishTime)}</span></li>`).join('');
    this.el['results-panel'].classList.remove('hidden');
  }

  hideResults() { this.el['results-panel'].classList.add('hidden'); }
}
