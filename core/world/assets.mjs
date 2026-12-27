// The public, local runtime paths. Every map uses the same versioned library.
const folders = {
  'car-lite2.glb':'models', 'car-lite3.glb':'models', 'car-lite4.glb':'models', 'car-lite5.glb':'models', 'car-lite6.glb':'models', 'car-lite7.glb':'models', 'car-lite8.glb':'models', 'car-lite9.glb':'models', 'cadas.glb':'models', 'cadas2.glb':'models', 'benteng-old.glb':'models',
  '125zr-pilar.glb':'models', 'teslaroy-roadworthy.glb':'models', 'teslaroy-traffic-lod.glb':'models', 'jacaranda-tree.glb':'models',
  'fern_02.glb':'models', 'grass_medium_02.glb':'models',
  'shrub_02.glb':'models', 'rock_moss_set_01.glb':'models',
  'tree-impostor.png':'models','sky.hdr':'environment',
  'asphalt_02-color.jpg':'materials','asphalt_02-normal.jpg':'materials',
  'asphalt_02-rough.jpg':'materials','leafy_grass-color.jpg':'materials',
  'leafy_grass-normal.jpg':'materials','forest_ground_04-color.jpg':'materials',
  'forest_ground_04-normal.jpg':'materials'
};
export const WORLD_ASSETS=Object.freeze(folders);
export function worldAssetURL(name, base=document.baseURI) {
  const dir=folders[name];
  if(!dir) throw Error('Unknown PILAR asset: '+name);
  return new URL('../../assets/world/'+dir+'/'+name, base).href;
}
