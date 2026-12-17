CREATE TABLE IF NOT EXISTS chess_game (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL,
  moves TEXT NOT NULL
);
INSERT OR IGNORE INTO chess_game (id, revision, moves) VALUES (1, 0, '[]');
