const { createHash } = require('node:crypto');
const leads = ['youngman', 'baker', 'mechanic', 'youngwoman'];
const supports = ['teacher', 'rancher', 'shopper', 'goldman'];

function createEpisodeCast(episode) {
  const seed = createHash('sha256').update(episode).digest();
  const hue = seed.readUInt16BE(0) % 360;
  const role = (name, base, color, spread) => ({
    id: `${/^\d/.test(episode) ? 'episode-' : ''}${episode}-${name}`,
    base,
    look: { bigArms: false, main: `hsl(${color}, 46%, 46%)`, accent: `hsl(${(color + 44) % 360}, 52%, 52%)` },
    shape: { w: 1 + spread * 0.005 },
  });
  return {
    lead: role('lead', leads[seed[2] % leads.length], hue, (seed[3] % 9) - 4),
    support: role('support', supports[seed[4] % supports.length], (hue + 148) % 360, (seed[5] % 9) - 4),
  };
}

module.exports = { createEpisodeCast };

// Keep createEpisodeCast() available for callers that want a different cast per episode.
const { resident } = require('./village-cast.cjs');
function storyCast(episode, { lead = 'juan', support = lead === 'carding' ? 'juan' : 'carding' } = {}) {
  const cast = createEpisodeCast(episode);
  for (const [role, key] of Object.entries({ lead, support })) {
    if (key !== 'auto') cast[role] = resident(key, cast[role].id);
  }
  return cast;
}
module.exports.storyCast = storyCast;
