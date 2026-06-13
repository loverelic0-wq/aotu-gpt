// SQLite 历史库（Node 24 内置 node:sqlite，零原生依赖）。
// 一条记录 = 一次出图任务的最终结果（成功或失败都入库）。
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

mkdirSync("data", { recursive: true });
const db = new DatabaseSync(join("data", "aotu.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS generations (
    id          TEXT PRIMARY KEY,
    scene_id    TEXT NOT NULL,
    scene_label TEXT NOT NULL,
    title       TEXT NOT NULL,
    args_json   TEXT NOT NULL,
    prompt      TEXT NOT NULL,
    size        TEXT,
    quality     TEXT,
    model       TEXT,
    status      TEXT NOT NULL,         -- done / failed
    file        TEXT,                  -- output/xxx.png（成功时）
    error       TEXT,                  -- 失败原因
    hint        TEXT,                  -- 失败修复提示
    latency_ms  INTEGER,
    created_at  INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_gen_created ON generations(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_gen_scene ON generations(scene_id);
`);

export interface GenerationRow {
  id: string;
  scene_id: string;
  scene_label: string;
  title: string;
  args_json: string;
  prompt: string;
  size: string | null;
  quality: string | null;
  model: string | null;
  status: string;
  file: string | null;
  error: string | null;
  hint: string | null;
  latency_ms: number | null;
  created_at: number;
}

const insertStmt = db.prepare(`
  INSERT INTO generations
    (id, scene_id, scene_label, title, args_json, prompt, size, quality, model, status, file, error, hint, latency_ms, created_at)
  VALUES
    (@id, @scene_id, @scene_label, @title, @args_json, @prompt, @size, @quality, @model, @status, @file, @error, @hint, @latency_ms, @created_at)
`);

export function insertGeneration(row: GenerationRow): void {
  insertStmt.run(row as unknown as Record<string, any>);
}

export interface HistoryQuery {
  scene?: string;
  q?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

export function queryHistory(opts: HistoryQuery): { items: GenerationRow[]; total: number; page: number; pageSize: number } {
  const where: string[] = [];
  const params: Record<string, any> = {};
  if (opts.scene && opts.scene !== "all") {
    where.push("scene_id = @scene");
    params.scene = opts.scene;
  }
  if (opts.status && opts.status !== "all") {
    where.push("status = @status");
    params.status = opts.status;
  }
  if (opts.q && opts.q.trim()) {
    where.push("(title LIKE @q OR prompt LIKE @q)");
    params.q = `%${opts.q.trim()}%`;
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 24));
  const offset = (page - 1) * pageSize;

  const total = (db.prepare(`SELECT COUNT(*) AS c FROM generations ${whereSql}`).get(params) as { c: number }).c;
  const items = db
    .prepare(`SELECT * FROM generations ${whereSql} ORDER BY created_at DESC LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit: pageSize, offset }) as unknown as GenerationRow[];

  return { items, total, page, pageSize };
}

export function getGeneration(id: string): GenerationRow | undefined {
  return db.prepare("SELECT * FROM generations WHERE id = ?").get(id) as unknown as GenerationRow | undefined;
}

export function sceneCounts(): Record<string, number> {
  const rows = db.prepare("SELECT scene_id, COUNT(*) AS c FROM generations GROUP BY scene_id").all() as {
    scene_id: string;
    c: number;
  }[];
  const out: Record<string, number> = {};
  for (const r of rows) out[r.scene_id] = r.c;
  return out;
}
