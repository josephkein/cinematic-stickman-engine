const fields = new Set('skin hair hairStyle hat hatCol hatBand outfit main second accent pants apron dots lace glasses mustache bigArms scale headK wide shoe'.split(' '));

export function registerCharacter(looks, shapes, id, {base, look = {}, shape = {}, portrait}) {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error('Invalid Styx character ID: '+id);
  if (Object.hasOwn(looks,id)) throw new Error('Styx character already registered: '+id);
  if (!Object.hasOwn(looks,base) || !Object.hasOwn(shapes,base)) throw new Error('Unknown base Styx character: '+base);
  for (const [key,value] of Object.entries(look)) {
    if (!fields.has(key) || (
      ['scale','headK','wide'].includes(key) && (!Number.isFinite(value) || value<=0)
    )) throw new Error('Invalid Styx appearance field: '+key);
  }
  for (const [key,value] of Object.entries(shape)) {
    if (!Object.hasOwn(shapes[base],key) || !Number.isFinite(value) ||
       (['w','h','sq'].includes(key) && value<=0)) throw new Error('Invalid Styx silhouette field: '+key);
  }
  if (portrait !== undefined && !['juan','rosa','carding'].includes(portrait))
    throw new Error('Unknown cast portrait: '+portrait);
  looks[id] = {...looks[base],...look,...(portrait ? {portrait} : {})};
  // Portrait artwork includes its own hat. Suppress the rig's separate bouncing hat.
  if (looks[id].portrait) looks[id].hat = null;
  shapes[id] = {...shapes[base],...shape};
  return id;
}
