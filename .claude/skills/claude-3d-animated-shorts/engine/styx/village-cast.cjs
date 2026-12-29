// Persistent identities. Episode IDs remain local so multiple actors can share a rig.
const residents = {
  juan: {
    name: 'Mang Juan',
    base: 'oldman',
    main: '#2359a3',
    second: '#fff1cc',
    accent: '#e04a2c',
    pants: '#23304a',
    hair: '#c5ced7',
    hatCol: '#edb955',
    hatBand: '#284e89',
    shoe: '#603b28',
  },
  carding: {
    name: 'Mang Carding',
    base: 'man',
    main: '#ef9e32',
    second: '#fff1c9',
    accent: '#197b74',
    pants: '#62382d',
    hair: '#422932',
    hatCol: '#c44732',
    hatBand: '#ffce6b',
    shoe: '#452d29',
  },
  rosa: {
    name: 'Aling Rosa',
    base: 'teacher',
    main: '#a73858',
    second: '#fff0d0',
    accent: '#188277',
    pants: '#243e48',
    hair: '#382843',
    hatCol: '#f35d4d',
    hatBand: '#ffcf48',
    shoe: '#572739',
  },
};

function resident(key, id) {
  if (!Object.hasOwn(residents, key)) throw Error('Choose juan, carding, rosa or auto for the cast');
  const { name, base, ...colors } = residents[key];
  return {
    id,
    name,
    base,
    portrait: key,
    look: {
      ...colors,
      scale: 1,
      headK: 1,
      wide: 1,
      hat: null,
      glasses: false,
      mustache: false,
      bigArms: false,
    },
  };
}
module.exports = { resident };
