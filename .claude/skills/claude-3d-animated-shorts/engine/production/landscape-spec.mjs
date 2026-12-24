export const SKY = 'kloofendal_48d_partly_cloudy_puresky';
export const GRASS = 'grass_bermuda_01',
  FERN = 'fern_02';
const verge = ['grass_ground', 'dirt_floor', GRASS, FERN];
const palettes = {
  farm: [...verge, 'tree_bark_03', 'farm_soil'],
  village: [...verge, 'brick_wall_001', 'clay_roof_tiles', 'old_wood_floor'],
  forest: ['forest_ground_04', 'tree_bark_03', 'dirt_floor', GRASS, FERN],
  beach: ['coast_sand_01', 'palm_bark'],
  city: ['brick_wall_001', 'asphalt_02'],
  school: ['old_wood_floor'],
  hospital: ['old_wood_floor'],
  house: ['old_wood_floor'],
};
export function landscapeAssets(plan) {
  if (plan?.cinematic?.landscape !== 'natural') return [];
  const id = plan.shots[0].environment;
  if (!Object.hasOwn(palettes, id)) throw Error('Unknown landscape ' + id);
  const custom = plan.assets.environments.find((a) => a.id === id)?.path;
  return custom ? [SKY] : [SKY, ...palettes[id]];
}
