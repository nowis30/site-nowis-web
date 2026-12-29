// Static statements only. Runtime parameters are always bound by Prisma.
export const podiumSchema = [
  'CREATE SCHEMA IF NOT EXISTS nowis_games',
  'REVOKE ALL ON SCHEMA nowis_games FROM PUBLIC',
  `CREATE TABLE IF NOT EXISTS nowis_games.players(
    player uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    nickname varchar(18) NOT NULL
  )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS unique_nickname ON nowis_games.players(lower(nickname))',
  `CREATE TABLE IF NOT EXISTS nowis_games.scores(
    player uuid NOT NULL REFERENCES nowis_games.players(player) ON DELETE CASCADE,
    game varchar(40) NOT NULL, value integer NOT NULL CHECK(value <> 0),
    reached timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY (game,player)
  )`,
  'CREATE INDEX IF NOT EXISTS champions ON nowis_games.scores(game,value DESC,reached,player)',
  `CREATE TABLE IF NOT EXISTS nowis_games.passes(
    session uuid NOT NULL REFERENCES public.ai_community_sessions(id) ON DELETE CASCADE,
    game varchar(40) NOT NULL, digest text UNIQUE NOT NULL, expires timestamptz NOT NULL,
    PRIMARY KEY(session,game)
  )`,
  ...['players', 'scores', 'passes'].map(
    (table) => 'ALTER TABLE nowis_games.' + table + ' ENABLE ROW LEVEL SECURITY',
  ),
];
export const saveBest = `INSERT INTO nowis_games.scores AS s (player,game,value)
  SELECT player,$2::text,$3::int FROM nowis_games.players WHERE player=$1::uuid
  ON CONFLICT (game,player) DO UPDATE SET value=EXCLUDED.value,reached=clock_timestamp()
  WHERE EXCLUDED.value > s.value`;
export const podiumQuery = `SELECT game,nickname,abs(value) AS score FROM (
  SELECT game,nickname,value,row_number() OVER (PARTITION BY game ORDER BY value DESC,reached,s.player) AS place
  FROM nowis_games.scores s JOIN nowis_games.players p USING(player)
  JOIN public.users u ON u.id=p.player AND u."isActive"
  LEFT JOIN public.contacts c ON c.id=u."contactId"
  WHERE c."deletedAt" IS NULL
) ranked WHERE place<=3 ORDER BY game,place`;
export const grantPass = `INSERT INTO nowis_games.passes (session,game,digest,expires)
  SELECT a.id,$2::text,$3::text,LEAST(a."expiresAt",now()+interval '4 hours')
  FROM public.ai_community_sessions a JOIN nowis_games.players p ON p.player=a."userId"
  WHERE a."tokenHash"=$1 AND a."expiresAt">now()
  ON CONFLICT(session,game) DO UPDATE SET digest=EXCLUDED.digest,expires=EXCLUDED.expires`;
export const redeemPass = `SELECT a."userId" AS player,a."identityHash" AS identity
  FROM nowis_games.passes t JOIN public.ai_community_sessions a ON a.id=t.session
  WHERE t.digest=$1 AND t.game=$2 AND t.expires>now() AND a."expiresAt">now()`;
