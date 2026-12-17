import { Chess } from 'chess.js';

const square = /^[a-h][1-8]$/u;
const displayName = /^[^\p{C}]{1,24}$/u;
const nameKey = (name) => name.normalize('NFKC').toLowerCase();
const encoder = new TextEncoder();

async function authorized(password, secret) {
  if (!secret || typeof password !== 'string' || password.length > 256) return false;
  const [submitted, expected] = await Promise.all(
    [password, secret].map(async (value) => new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))),
  );
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= submitted[i] ^ expected[i];
  return difference === 0;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const origins = new Set([env.SITE_ORIGIN, ...(env.DEV_ORIGINS ?? '').split(',').filter(Boolean)]);
    if (origin && !origins.has(origin)) return new Response(null, { status: 403 });
    const headers = { 'Cache-Control': 'no-store', 'Vary': 'Origin' };
    if (origin) headers['Access-Control-Allow-Origin'] = origin;
    if (request.method === 'OPTIONS') return new Response(null, {
      status: 204,
      headers: { ...headers, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' },
    });

    const response = (body, status = 200) => Response.json(body, { status, headers });
    const error = (message, status) => response({ error: message }, status);
    const path = new URL(request.url).pathname;
    const getGame = async () => {
      const row = await env.DB.prepare('SELECT revision, moves FROM chess_game WHERE id = 1').first();
      return { revision: row.revision, moves: JSON.parse(row.moves) };
    };

    try {
      if (request.method === 'GET' && path === '/game') return response(await getGame());
      if (request.method !== 'POST' || !['/move', '/session'].includes(path)) return error('Страница не найдена.', 404);
      const raw = await request.text();
      if (raw.length > 2048) return error('Запрос слишком длинный.', 413);
      let body;
      try { body = JSON.parse(raw); } catch { return error('Некорректный запрос.', 400); }
      if (!body || typeof body !== 'object') return error('Некорректный запрос.', 400);
      if (path === '/session') {
        return await authorized(body.password, env.BLACK_PASSWORD)
          ? response({ color: 'b' })
          : error('Пароль не подошёл.', 403);
      }

      const by = typeof body.name === 'string' ? body.name.normalize('NFKC').trim().replace(/ +/g, ' ') : '';
      const { from, to, promotion, revision, color } = body;
      if (!displayName.test(by) || !Number.isSafeInteger(revision) || revision < 0 ||
          typeof from !== 'string' || !square.test(from) || typeof to !== 'string' || !square.test(to) ||
          !['q', 'r', 'b', 'n'].includes(promotion) || !['w', 'b'].includes(color)) {
        return error('Проверьте имя и ход.', 400);
      }
      if (color === 'b' && !await authorized(body.password, env.BLACK_PASSWORD)) {
        return error('Для хода чёрных нужен пароль.', 403);
      }
      const game = await getGame();
      if (game.revision !== revision) return error('Доска уже обновилась. Выберите ход заново.', 409);
      const chess = new Chess();
      for (const move of game.moves) chess.move({ from: move.from, to: move.to, promotion: move.promotion });
      if (chess.isGameOver()) return error('Партия завершена.', 409);
      if (chess.turn() !== color) return error('Сейчас ход другой стороны.', 409);
      const previous = game.moves.filter((move) => move.color === 'w').slice(-3);
      if (color === 'w' && previous.length === 3 && previous.every((move) => nameKey(move.by) === nameKey(by))) {
        return error('Вы сделали три хода белых подряд. Следующий ход должен сделать другой игрок.', 409);
      }
      let move;
      try { move = chess.move({ from, to, promotion }); } catch { return error('Такой ход невозможен.', 400); }
      game.moves.push({ from, to, promotion, color, by, san: move.san });
      const result = await env.DB.prepare(
        'UPDATE chess_game SET moves = ?, revision = revision + 1 WHERE id = 1 AND revision = ?',
      ).bind(JSON.stringify(game.moves), revision).run();
      return result.meta.changes === 1
        ? response({ ...game, revision: revision + 1 })
        : error('Кто-то уже сходил. Доска сейчас обновится.', 409);
    } catch (problem) {
      console.error(problem instanceof Error ? problem.message : 'Chess API error');
      return error('Не удалось связаться с хранилищем партии.', 503);
    }
  },
};
