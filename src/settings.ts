// 运行时设置存储：data/settings.json 覆盖 .env 默认值。
// 这样不懂改后端的人可以全程在前端「设置」面板里配 key / base URL / 模型，
// 同时保留 .env 作为开发者默认值 / 兜底。
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const SETTINGS_PATH = join("data", "settings.json");

interface StoredSettings {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
}

function readStored(): StoredSettings {
  try {
    return JSON.parse(readFileSync(SETTINGS_PATH, "utf8")) as StoredSettings;
  } catch {
    return {};
  }
}

let stored: StoredSettings = readStored();

const ENV_DEFAULTS = {
  apiKey: process.env.OPENAI_API_KEY ?? "",
  baseUrl: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
  model: process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-1",
};

export interface EffectiveSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
}

/** 生效设置：UI 保存的值优先，否则用 .env 默认 */
export function getSettings(): EffectiveSettings {
  return {
    apiKey: stored.apiKey ?? ENV_DEFAULTS.apiKey,
    baseUrl: (stored.baseUrl || ENV_DEFAULTS.baseUrl).replace(/\/+$/, ""),
    model: stored.model || ENV_DEFAULTS.model,
  };
}

/** 保存（部分更新）。undefined 的字段不动，空字符串会清除该项回退到 .env */
export function saveSettings(p: { apiKey?: string; baseUrl?: string; model?: string }): void {
  if (p.apiKey !== undefined) {
    if (p.apiKey === "") delete stored.apiKey;
    else stored.apiKey = p.apiKey;
  }
  if (p.baseUrl !== undefined) stored.baseUrl = p.baseUrl.trim();
  if (p.model !== undefined) stored.model = p.model.trim();
  mkdirSync("data", { recursive: true });
  writeFileSync(SETTINGS_PATH, JSON.stringify(stored, null, 2), "utf8");
}

function maskKey(k: string): string {
  if (k.length <= 10) return "••••";
  return `${k.slice(0, 4)}••••${k.slice(-4)}`;
}

/** 给前端看的安全版本：不回传完整 key */
export function getPublicSettings() {
  const s = getSettings();
  return {
    baseUrl: s.baseUrl,
    model: s.model,
    hasKey: Boolean(s.apiKey),
    keyMask: s.apiKey ? maskKey(s.apiKey) : "",
    keyFromUi: stored.apiKey !== undefined,
    baseUrlFromUi: stored.baseUrl !== undefined,
    modelFromUi: stored.model !== undefined,
  };
}
