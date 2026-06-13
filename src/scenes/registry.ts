// 场景注册表：收集所有场景，提供按 id 查找 + 列出元信息。
import { type Scene, type SceneMeta, toMeta } from "./types.js";
import { packagingScene } from "./packaging.js";
import { booth3dScene } from "./booth-3d.js";
import { boothDualviewScene } from "./booth-dualview.js";
import { diningStandeeScene } from "./dining-standee.js";
import { lightPosterScene } from "./light-poster.js";
import { scienceBookletScene } from "./science-booklet.js";
import { rareStyleScene } from "./rare-style.js";

// 顺序即前端侧栏展示顺序
export const SCENES: Scene[] = [
  packagingScene,
  booth3dScene,
  boothDualviewScene,
  diningStandeeScene,
  lightPosterScene,
  scienceBookletScene,
  rareStyleScene,
];

const byId = new Map(SCENES.map((s) => [s.id, s]));

export function getScene(id: string): Scene | undefined {
  return byId.get(id);
}

export function listSceneMeta(): SceneMeta[] {
  return SCENES.map(toMeta);
}
