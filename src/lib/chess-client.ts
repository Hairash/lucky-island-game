import { Chess, type Color, type Square } from 'chess.js';

interface PlayedMove {
  from: Square;
  to: Square;
  promotion: string;
  color: Color;
  san: string;
  by: string;
}
interface Game { revision: number; moves: PlayedMove[] }

const board = document.querySelector<HTMLDivElement>('#board')!;
const entry = document.querySelector<HTMLDialogElement>('#entry')!;
const entryError = document.querySelector<HTMLParagraphElement>('#entry-error')!;
const playerName = document.querySelector<HTMLParagraphElement>('#player-name')!;
const form = document.querySelector<HTMLFormElement>('#nameForm')!;
const nameInput = document.querySelector<HTMLInputElement>('#name')!;
const passwordInput = document.querySelector<HTMLInputElement>('#password');
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const note = document.querySelector<HTMLParagraphElement>('#note')!;
const history = document.querySelector<HTMLOListElement>('#moves')!;
const empty = document.querySelector<HTMLParagraphElement>('#empty')!;
const promotion = document.querySelector<HTMLDialogElement>('#promotion')!;
const api = document.body.dataset.chessApi?.replace(/\/$/, '');
const color: Color = document.body.dataset.color === 'b' ? 'b' : 'w';
const pieces = {
  k: ['♚', 'король'], q: ['♛', 'ферзь'], r: ['♜', 'ладья'],
  b: ['♝', 'слон'], n: ['♞', 'конь'], p: ['♟', 'пешка'],
};
const files = 'abcdefgh';
const cookie = 'lucky-chess-name=';
const nameKey = (name: string) => name.normalize('NFKC').toLowerCase();
let name = '';
try { name = decodeURIComponent(document.cookie.split('; ').find((item) => item.startsWith(cookie))?.slice(cookie.length) ?? ''); } catch { /* Invalid cookie. */ }
nameInput.value = name;
let password = '';
if (name) {
  playerName.textContent = name;
  playerName.hidden = false;
  nameInput.required = false;
  document.querySelector<HTMLElement>('#name-label')!.hidden = true;
}
if (!name || passwordInput) {
  entry.addEventListener('cancel', (event) => event.preventDefault());
  entry.showModal();
  (name && passwordInput ? passwordInput : nameInput).focus();
}
function showEntryError(message: string) {
  entryError.textContent = message;
  entryError.hidden = !message;
}

let game: Game | undefined;
let chess = new Chess();
let selected: Square | undefined;
let busy = false;
let syncing = false;
let connected = false;
let connectionFailed = false;

async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(api + path, {
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Запрос не удался.');
  return result;
}

function apply(next: Game) {
  if (game && next.revision <= game.revision) return;
  const position = new Chess();
  for (const move of next.moves) position.move({ from: move.from, to: move.to, promotion: move.promotion });
  chess = position;
  game = next;
  selected = undefined;
  const rows: HTMLLIElement[] = [];
  for (let i = 0; i < next.moves.length; i += 2) {
    const row = document.createElement('li');
    const number = document.createElement('span');
    number.textContent = i / 2 + 1 + '.';
    number.className = 'n';
    row.append(number);
    for (const move of next.moves.slice(i, i + 2)) {
      const cell = document.createElement('span');
      const player = document.createElement('small');
      cell.className = 'm';
      cell.textContent = move.san;
      player.textContent = move.by;
      cell.append(player);
      row.append(cell);
    }
    rows.push(row);
  }
  history.replaceChildren(...rows);
  history.scrollTop = history.scrollHeight;
  empty.hidden = rows.length > 0;
}

function streakBlocked() {
  const last = game?.moves.filter((move) => move.color === 'w').slice(-3);
  return color === 'w' && last?.length === 3 && last.every((move) => nameKey(move.by) === nameKey(name));
}

function canMove() {
  return Boolean(connected && game && name && !busy && (color === 'w' || password) &&
    chess.turn() === color && !chess.isGameOver() && !streakBlocked());
}

function render() {
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.sq : undefined;
  const live = canMove();
  const last = game?.moves.at(-1);
  const position = chess.board();
  const targets = selected && live ? chess.moves({ square: selected, verbose: true }) : [];
  const cells: HTMLButtonElement[] = [];
  for (let i = 0; i < 64; i++) {
    const row = Math.floor(i / 8);
    const col = i % 8;
    const r = color === 'b' ? 7 - row : row;
    const c = color === 'b' ? 7 - col : col;
    const square = (files[c] + (8 - r)) as Square;
    const piece = position[r][c];
    const target = targets.find((move) => move.to === square);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sq';
    button.dataset.sq = square;
    button.disabled = !live;
    button.classList.toggle('d', Boolean((r + c) % 2));
    button.classList.toggle('sel', selected === square);
    button.classList.toggle('last', last?.from === square || last?.to === square);
    button.classList.toggle('chk', piece?.type === 'k' && piece.color === chess.turn() && chess.isCheck());
    if (target) button.classList.add(target.isCapture() || target.isEnPassant() ? 'cap' : 'dot');
    button.setAttribute('aria-label', piece ? square + ' ' + (piece.color === 'w' ? 'белые' : 'чёрные') + ', ' + pieces[piece.type][1] : square);
    if (piece) {
      const icon = document.createElement('span');
      icon.className = 'pc ' + piece.color;
      icon.textContent = pieces[piece.type][0] + '\uFE0E';
      icon.setAttribute('aria-hidden', 'true');
      button.append(icon);
    }
    if (col === 0 || row === 7) {
      for (const [show, cls, value] of [[col === 0, 'r', String(8 - r)], [row === 7, 'f', files[c]]] as const) {
        if (!show) continue;
        const coordinate = document.createElement('span');
        coordinate.className = 'co ' + cls;
        coordinate.textContent = value;
        coordinate.setAttribute('aria-hidden', 'true');
        button.append(coordinate);
      }
    }
    cells.push(button);
  }
  board.replaceChildren(...cells);
  if (focused && live) cells.find((cell) => cell.dataset.sq === focused)?.focus({ preventScroll: true });

  const side = chess.turn() === 'w' ? 'Ход белых.' : 'Ход чёрных.';
  status.textContent = !api ? 'Общая партия пока не подключена.' :
    !connected ? (connectionFailed ? 'Не удалось подключиться к партии. Повторяем попытку…' : 'Подключаемся к общей партии…') :
    chess.isCheckmate() ? (chess.turn() === 'w' ? 'Мат. Победили чёрные.' : 'Мат. Победили белые.') :
    chess.isDraw() ? 'Ничья.' :
    busy ? 'Сохраняем ход…' :
    !name ? side + ' Введите имя, чтобы играть.' :
    color === 'b' && !password ? side + ' Введите пароль для игры за чёрных.' :
    chess.turn() === color && streakBlocked() ? 'Нельзя делать больше 3х ходов подряд.' :
    side + (chess.isCheck() ? ' Шах.' : '');
}

async function refresh() {
  if (!api || syncing) return;
  syncing = true;
  try {
    const revision = game?.revision;
    const next = await request<Game>('/game');
    const changed = !connected || revision !== next.revision;
    connected = true;
    connectionFailed = false;
    apply(next);
    if (changed) render();
  } catch (error) {
    if (!connectionFailed) console.error("Не удалось загрузить шахматную партию", api, error);
    connectionFailed = true;
    connected = false;
    render();
  } finally { syncing = false; }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const candidate = (name || nameInput.value).normalize('NFKC').trim().replace(/ +/g, ' ');
  if (!/^[^\p{C}]{1,24}$/u.test(candidate)) {
    showEntryError('Введите имя длиной от 1 до 24 символов.');
    return;
  }
  const submitted = passwordInput?.value;
  if (passwordInput && !api) {
    showEntryError('Общая партия пока не подключена.');
    return;
  }
  if (passwordInput && !submitted) {
    showEntryError('Введите пароль.');
    return;
  }
  showEntryError('');
  if (submitted) {
    try { await request('/session', { password: submitted }); }
    catch (error) {
      showEntryError(error instanceof Error ? error.message : 'Вход не удался.');
      return;
    }
    password = submitted;
  }
  name = candidate;
  nameInput.value = name;
  const path = location.pathname.replace(/\/musya\/?$/, '/');
  document.cookie = cookie + encodeURIComponent(name) + '; Max-Age=31536000; Path=' + path +
    '; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
  playerName.textContent = name;
  playerName.hidden = false;
  if (passwordInput) passwordInput.value = '';
  entry.close();
  render();
});

board.addEventListener('click', async (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-sq]');
  if (!button || !game || !canMove()) return;
  const to = button.dataset.sq as Square;
  const from = selected;
  const legal = from ? chess.moves({ square: from, verbose: true }).filter((move) => move.to === to) : [];
  if (!from || !legal.length) {
    selected = from !== to && chess.get(to)?.color === color ? to : undefined;
    render();
    return;
  }
  const revision = game.revision;
  let piece = 'q';
  if (legal.some((move) => move.promotion)) {
    promotion.returnValue = '';
    promotion.showModal();
    await new Promise<void>((resolve) => promotion.addEventListener('close', () => resolve(), { once: true }));
    piece = promotion.returnValue;
    if (!piece || revision !== game.revision || !canMove()) return;
  }
  busy = true;
  note.textContent = '';
  render();
  try {
    apply(await request<Game>('/move', { name, revision, from, to, promotion: piece, color, ...(color === 'b' && { password }) }));
  } catch (error) {
    note.textContent = error instanceof Error ? error.message : 'Не удалось сохранить ход.';
    await refresh();
  } finally {
    selected = undefined;
    busy = false;
    render();
  }
});

render();
void refresh();
if (api) {
  setInterval(() => { if (!document.hidden) void refresh(); }, 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
}
