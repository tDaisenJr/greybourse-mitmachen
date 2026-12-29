export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT NOT NULL, name TEXT NOT NULL,
  company TEXT DEFAULT '', vat TEXT DEFAULT '', city TEXT DEFAULT '', country TEXT DEFAULT 'Deutschland', bio TEXT DEFAULT '',
  dealer TEXT DEFAULT 'none', admin INTEGER DEFAULT 0, suspended INTEGER DEFAULT 0, deleted INTEGER DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER, created INTEGER, expires INTEGER);
CREATE TABLE IF NOT EXISTS resets(token TEXT PRIMARY KEY, user_id INTEGER, expires INTEGER);
CREATE TABLE IF NOT EXISTS listings(id INTEGER PRIMARY KEY, seller_id INTEGER, brand TEXT, model TEXT, ref TEXT DEFAULT '', nref TEXT DEFAULT '', year INTEGER,
  condition TEXT, box INTEGER DEFAULT 0, papers INTEGER DEFAULT 0, mm REAL, material TEXT DEFAULT '', movement TEXT DEFAULT '', price INTEGER,
  negotiable INTEGER DEFAULT 1, vat_type TEXT DEFAULT 'privat', shipping INTEGER DEFAULT 0, city TEXT DEFAULT '', country TEXT DEFAULT '', descr TEXT DEFAULT '',
  status TEXT DEFAULT 'active', group_id INTEGER, views INTEGER DEFAULT 0, created INTEGER, updated INTEGER);
CREATE INDEX IF NOT EXISTS i_list ON listings(status, created);
CREATE INDEX IF NOT EXISTS i_nref ON listings(nref);
CREATE TABLE IF NOT EXISTS images(id INTEGER PRIMARY KEY, listing_id INTEGER, url TEXT, pos INTEGER);
CREATE INDEX IF NOT EXISTS i_img ON images(listing_id);
CREATE TABLE IF NOT EXISTS favorites(user_id INTEGER, listing_id INTEGER, created INTEGER, PRIMARY KEY(user_id, listing_id));
CREATE TABLE IF NOT EXISTS searches(id INTEGER PRIMARY KEY, user_id INTEGER, name TEXT, query TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS offers(id INTEGER PRIMARY KEY, listing_id INTEGER, buyer_id INTEGER, amount INTEGER, turn TEXT DEFAULT 'seller', message TEXT DEFAULT '',
  status TEXT DEFAULT 'open', created INTEGER);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, listing_id INTEGER, trade_id INTEGER, title TEXT, buyer_id INTEGER, seller_id INTEGER, amount INTEGER,
  status TEXT DEFAULT 'agreed', tracking TEXT DEFAULT '', created INTEGER, updated INTEGER);
CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY, order_id INTEGER, author_id INTEGER, target_id INTEGER, stars INTEGER, text TEXT, created INTEGER, UNIQUE(order_id, author_id));
CREATE TABLE IF NOT EXISTS threads(id INTEGER PRIMARY KEY, a_id INTEGER, b_id INTEGER, listing_id INTEGER, read_a INTEGER DEFAULT 0, read_b INTEGER DEFAULT 0, updated INTEGER);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, thread_id INTEGER, user_id INTEGER, text TEXT, image TEXT DEFAULT '', created INTEGER);
CREATE INDEX IF NOT EXISTS i_msg ON messages(thread_id, id);
CREATE TABLE IF NOT EXISTS groups(id INTEGER PRIMARY KEY, name TEXT, descr TEXT DEFAULT '', rules TEXT DEFAULT '', kind TEXT DEFAULT 'club', access TEXT DEFAULT 'open',
  color TEXT DEFAULT 'bordeaux', member_invites INTEGER DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS members(group_id INTEGER, user_id INTEGER, role TEXT DEFAULT 'member', status TEXT DEFAULT 'active', invited INTEGER DEFAULT 0,
  joined INTEGER, last_read INTEGER DEFAULT 0, PRIMARY KEY(group_id, user_id));
CREATE TABLE IF NOT EXISTS invites(code TEXT PRIMARY KEY, group_id INTEGER, created_by INTEGER, note TEXT DEFAULT '', uses INTEGER DEFAULT 0, max_uses INTEGER, expires INTEGER, revoked INTEGER DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY, group_id INTEGER, user_id INTEGER, text TEXT, image TEXT DEFAULT '', pinned INTEGER DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY, post_id INTEGER, user_id INTEGER, text TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS likes(post_id INTEGER, user_id INTEGER, PRIMARY KEY(post_id, user_id));
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, group_id INTEGER, user_id INTEGER, text TEXT, image TEXT DEFAULT '', created INTEGER);
CREATE INDEX IF NOT EXISTS i_chat ON chat(group_id, id);
CREATE TABLE IF NOT EXISTS trades(id INTEGER PRIMARY KEY, user_id INTEGER, type TEXT, brand TEXT, model TEXT, ref TEXT, nref TEXT, year INTEGER, condition TEXT, box INTEGER, papers INTEGER,
  price INTEGER, note TEXT DEFAULT '', image TEXT DEFAULT '', status TEXT DEFAULT 'open', taken_by INTEGER, expires INTEGER, created INTEGER);
CREATE INDEX IF NOT EXISTS i_trade ON trades(status, created);
CREATE TABLE IF NOT EXISTS trade_groups(trade_id INTEGER, group_id INTEGER, PRIMARY KEY(trade_id, group_id));
CREATE TABLE IF NOT EXISTS bids(id INTEGER PRIMARY KEY, trade_id INTEGER, user_id INTEGER, amount INTEGER, note TEXT DEFAULT '', status TEXT DEFAULT 'open', created INTEGER);
CREATE TABLE IF NOT EXISTS collection(id INTEGER PRIMARY KEY, user_id INTEGER, brand TEXT, model TEXT, ref TEXT, nref TEXT, year INTEGER, buy_price INTEGER, note TEXT DEFAULT '', created INTEGER);
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY, user_id INTEGER, text TEXT, link TEXT, read INTEGER DEFAULT 0, created INTEGER);
CREATE INDEX IF NOT EXISTS i_note ON notifications(user_id, read);
CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, user_id INTEGER, kind TEXT, target_id INTEGER, reason TEXT, status TEXT DEFAULT 'open', created INTEGER);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value REAL);
CREATE TABLE IF NOT EXISTS charges(id INTEGER PRIMARY KEY, user_id INTEGER, order_id INTEGER UNIQUE, kind TEXT, title TEXT, net INTEGER, vat INTEGER, bill TEXT, status TEXT DEFAULT 'open', created INTEGER);
CREATE INDEX IF NOT EXISTS i_charge ON charges(user_id, created);
CREATE TABLE IF NOT EXISTS aura(user_id INTEGER, reason TEXT, ref TEXT, points INTEGER, created INTEGER, PRIMARY KEY(user_id, reason, ref));
CREATE INDEX IF NOT EXISTS i_aura ON aura(created);
CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY, user_id INTEGER, title TEXT, text TEXT DEFAULT '', image TEXT DEFAULT '', best_id INTEGER, created INTEGER);
CREATE TABLE IF NOT EXISTS answers(id INTEGER PRIMARY KEY, question_id INTEGER, user_id INTEGER, text TEXT, created INTEGER);
CREATE INDEX IF NOT EXISTS i_answer ON answers(question_id);
CREATE TABLE IF NOT EXISTS votes(answer_id INTEGER, user_id INTEGER, PRIMARY KEY(answer_id, user_id));
CREATE TABLE IF NOT EXISTS plays(user_id INTEGER, day TEXT, kind TEXT, n INTEGER, listing_id INTEGER, answer INTEGER, points INTEGER, PRIMARY KEY(user_id, day, kind, n));
CREATE TABLE IF NOT EXISTS follows(user_id INTEGER, target_id INTEGER, created INTEGER, PRIMARY KEY(user_id, target_id));
CREATE INDEX IF NOT EXISTS i_follow ON follows(target_id);
CREATE TABLE IF NOT EXISTS games(id INTEGER PRIMARY KEY, msg_id INTEGER, group_id INTEGER, user_id INTEGER, kind TEXT, data TEXT, created INTEGER, ends INTEGER, done INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS i_games ON games(group_id, done);
CREATE TABLE IF NOT EXISTS moves(game_id INTEGER, user_id INTEGER, val TEXT, score REAL, created INTEGER, PRIMARY KEY(game_id,user_id));
CREATE TABLE IF NOT EXISTS wahlen(day TEXT PRIMARY KEY, a INTEGER, b INTEGER);
CREATE TABLE IF NOT EXISTS stimmen(day TEXT, user_id INTEGER, side INTEGER, PRIMARY KEY(day,user_id));
CREATE TABLE IF NOT EXISTS redeems(id INTEGER PRIMARY KEY, user_id INTEGER, kind TEXT, ref TEXT DEFAULT '', cost INTEGER, created INTEGER);
CREATE INDEX IF NOT EXISTS i_redeems ON redeems(user_id);
CREATE TABLE IF NOT EXISTS vouchers(id INTEGER PRIMARY KEY, user_id INTEGER, pct INTEGER, cost INTEGER, month TEXT, status TEXT DEFAULT 'active', saved INTEGER DEFAULT 0, created INTEGER, expires INTEGER, UNIQUE(user_id, month));
CREATE TABLE IF NOT EXISTS duels(code TEXT PRIMARY KEY, user_id INTEGER, items TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS duel_plays(code TEXT, user_id INTEGER, guesses TEXT, off REAL, created INTEGER, PRIMARY KEY(code, user_id));
CREATE TABLE IF NOT EXISTS stock(listing_id INTEGER PRIMARY KEY, cost INTEGER, bought TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS prices(id INTEGER PRIMARY KEY, listing_id INTEGER, price INTEGER, created INTEGER);
CREATE INDEX IF NOT EXISTS i_prices ON prices(listing_id);
CREATE INDEX IF NOT EXISTS i_rev ON reviews(target_id, stars);
CREATE INDEX IF NOT EXISTS i_seller ON listings(seller_id, status);
CREATE INDEX IF NOT EXISTS i_ord_s ON orders(seller_id, status);
CREATE INDEX IF NOT EXISTS i_ord_b ON orders(buyer_id);
CREATE INDEX IF NOT EXISTS i_ord_l ON orders(listing_id);
CREATE INDEX IF NOT EXISTS i_off ON offers(listing_id, status);
CREATE INDEX IF NOT EXISTS i_fav ON favorites(listing_id);
CREATE INDEX IF NOT EXISTS i_mem ON members(user_id, status);
CREATE INDEX IF NOT EXISTS i_post ON posts(group_id);
CREATE INDEX IF NOT EXISTS i_bid ON bids(trade_id);
CREATE INDEX IF NOT EXISTS i_vote ON votes(user_id);
CREATE TABLE IF NOT EXISTS reacts(msg_id INTEGER, user_id INTEGER, k TEXT, UNIQUE(msg_id, user_id, k));
CREATE TABLE IF NOT EXISTS poll_votes(msg_id INTEGER, user_id INTEGER, opt INTEGER, PRIMARY KEY(msg_id, user_id));
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, group_id INTEGER, user_id INTEGER, title TEXT, place TEXT, text TEXT DEFAULT '', starts INTEGER, max INTEGER, created INTEGER);
CREATE INDEX IF NOT EXISTS i_event ON events(group_id, starts);
CREATE TABLE IF NOT EXISTS rsvp(event_id INTEGER, user_id INTEGER, created INTEGER, PRIMARY KEY(event_id, user_id));
CREATE TABLE IF NOT EXISTS push(endpoint TEXT PRIMARY KEY, user_id INTEGER, data TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS news(id INTEGER PRIMARY KEY, url TEXT UNIQUE, kern TEXT, titel TEXT, quelle TEXT, lang TEXT, rubrik TEXT, marken TEXT DEFAULT '', breit INTEGER DEFAULT 0, t INTEGER, created INTEGER);
CREATE INDEX IF NOT EXISTS i_news ON news(t DESC);
CREATE INDEX IF NOT EXISTS i_newsk ON news(kern);
CREATE TABLE IF NOT EXISTS kurse(sym TEXT, stunde INTEGER, eur REAL, t INTEGER, PRIMARY KEY(sym, stunde));
CREATE TABLE IF NOT EXISTS eintraege(id INTEGER PRIMARY KEY, art TEXT, data TEXT, created INTEGER);
CREATE INDEX IF NOT EXISTS i_postc ON posts(created DESC);
CREATE INDEX IF NOT EXISTS i_com ON comments(post_id);
`;

// Spalten, die nach Version 1 dazukamen. Bestehende Datenbanken werden beim Start ergänzt.
const EXTRA = { posts: ["uhr TEXT DEFAULT ''", "mehr TEXT DEFAULT ''"], trades: ["firm TEXT DEFAULT ''", 'year_max INTEGER', "dial TEXT DEFAULT ''", "client TEXT DEFAULT ''", 'client_price INTEGER'], bids: ['year INTEGER', "condition TEXT DEFAULT ''", 'box INTEGER', 'papers INTEGER', "image TEXT DEFAULT ''", 'listing_id INTEGER'], invites: ['full INTEGER DEFAULT 0', 'test INTEGER DEFAULT 0'], searches: ['mail INTEGER DEFAULT 1', 'paused INTEGER DEFAULT 0', 'seen INTEGER'], notifications: ['von INTEGER'], chat: ['game_id INTEGER', 'rev INTEGER', 'reply_to INTEGER', 'edited INTEGER DEFAULT 0', 'deleted INTEGER DEFAULT 0', 'pinned INTEGER DEFAULT 0', 'listing_id INTEGER', 'poll TEXT'], members: ['typing INTEGER DEFAULT 0', 'muted INTEGER DEFAULT 0', 'seen INTEGER DEFAULT 0', 'invited_by INTEGER'], groups: ["film TEXT DEFAULT 'abend'", "cover TEXT DEFAULT ''", 'cover_y INTEGER DEFAULT 50', "emblem TEXT DEFAULT ''", "font TEXT DEFAULT 'modern'"], listings: ["cat TEXT DEFAULT 'uhr'", 'lug REAL', "fits TEXT DEFAULT ''", 'serial_hash TEXT', 'service INTEGER', "polished TEXT DEFAULT ''", "parts TEXT DEFAULT ''", 'spot INTEGER DEFAULT 0'], users: ["titel TEXT DEFAULT ''", "titel_bild TEXT DEFAULT ''", "via TEXT DEFAULT ''", 'privat INTEGER', "motiv TEXT DEFAULT 'guilloche'", 'reserven INTEGER DEFAULT 0', "plan TEXT DEFAULT 'provision'", 'plan_until INTEGER', 'plan_cancel INTEGER DEFAULT 0', 'aura INTEGER DEFAULT 0', 'streak INTEGER DEFAULT 0', "last_day TEXT DEFAULT ''", 'invited_by INTEGER', 'board INTEGER DEFAULT 1', "reserve_day TEXT DEFAULT ''", "goal TEXT DEFAULT ''", 'vat_rate REAL', "lang TEXT DEFAULT ''", "photo TEXT DEFAULT ''", "fokus TEXT DEFAULT ''"], orders: ['pct REAL', 'fee_net INTEGER DEFAULT 0', 'fee_vat INTEGER DEFAULT 0', 'discount INTEGER DEFAULT 0', 'voucher_id INTEGER', 'serial_tries INTEGER DEFAULT 0', 'serial_ok INTEGER'], questions: ["topic TEXT DEFAULT 'Sonstiges'", 'group_id INTEGER'], reviews: ["tags TEXT DEFAULT ''", 'offen INTEGER DEFAULT 1', 's_desc INTEGER', 's_ship INTEGER', 's_talk INTEGER', "reply TEXT DEFAULT ''"] };
export function migrate(all, exec) {
  for (const [t, cols] of Object.entries(EXTRA)) { const have = new Set(all(`PRAGMA table_info(${t})`).map((x) => x.name)); for (const c of cols) if (!have.has(c.split(' ')[0])) exec(`ALTER TABLE ${t} ADD COLUMN ${c}`); }
  exec("CREATE INDEX IF NOT EXISTS i_feed ON listings(created DESC) WHERE status IN('active','reserved') AND group_id IS NULL; CREATE INDEX IF NOT EXISTS i_aurasum ON aura(created,user_id,points); CREATE INDEX IF NOT EXISTS i_pneu ON prices(created DESC)");
  exec('CREATE INDEX IF NOT EXISTS i_postu ON posts(user_id, created DESC)');
  exec('CREATE INDEX IF NOT EXISTS i_market ON listings(cat, status, group_id, created DESC); CREATE INDEX IF NOT EXISTS i_serial ON listings(serial_hash); UPDATE chat SET rev=id WHERE rev IS NULL; CREATE INDEX IF NOT EXISTS i_chatrev ON chat(group_id, rev)');
}
