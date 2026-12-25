import { LEVELS } from '../data/levels.js';
import { text } from '../text/index.js';

/** The popup that lists every level. A native <dialog> gives keyboard focus, Escape and screen reader support. */
export class LevelPicker {
  /** @param onPick called with the chosen level */
  constructor(onPick) {
    this.onPick = onPick;
    this.dialog = document.querySelector('#levels');
    this.dialog.setAttribute('aria-label', text.menu.levelsTitle);

    this.dialog.addEventListener('click', (event) => {
      if (event.target === this.dialog) this.dialog.close(); // a click outside the panel
    });
    // Escape closes only this popup; it must not also resume a paused game.
    this.dialog.addEventListener('keydown', (event) => event.stopPropagation());
  }

  open(currentLevel) {
    const panel = element('div', 'panel');
    const list = element('ul');
    list.append(...LEVELS.map((level) => this.item(level, level === currentLevel)));

    const close = element('button', 'close', text.menu.close);
    close.addEventListener('click', () => this.dialog.close());

    panel.append(element('h3', '', text.menu.levelsTitle), element('div', 'tib'), list, close);
    this.dialog.replaceChildren(panel);
    this.dialog.showModal();
    this.dialog.querySelector('[aria-current]')?.focus();
  }

  item(level, isCurrent) {
    const button = element('button', 'level');
    button.disabled = !level.available;
    if (isCurrent) button.setAttribute('aria-current', 'true');

    const date = level.available ? level.date : `${level.date} · ${text.menu.comingSoon}`;
    button.append(
      element('span', 'number', level.number),
      nameOf(level),
      element('span', 'date', date),
      element('span', 'summary', level.summary),
    );
    button.addEventListener('click', () => {
      this.dialog.close();
      this.onPick(level);
    });

    const item = element('li');
    item.append(button);
    return item;
  }
}

/** The name in the player's language, with the Amharic name beside it. */
function nameOf(level) {
  const name = element('strong', '', level.name);
  name.append(element('span', 'ge', level.native));
  return name;
}

function element(tag, className = '', content = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}
