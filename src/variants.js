// Satu entri = satu jenis selotip. Angka panjang relatif terhadap jari-jari gulungan (1).
// height/core/size: [min, max], dipilih acak per seed.
// step: tebal ujung (makin besar makin gampang terlihat). shadow: gelap garis di tepi ujung.
// relief: tekstur permukaan yang dilukis di tape.js.
export const VARIANTS = [
  {
    id: 'coklat', name: 'Lakban Coklat', bg: '#9fc3d4',
    colors: ['#a8713a', '#9c6430', '#b07c45'], core: '#b99468',
    height: [0.82, 1.0], coreR: [0.6, 0.72], size: [0.98, 1.05],
    mat: { roughness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.12 },
    relief: 'film', step: 0.007, shadow: 0.42, tips: ['lurus', 'gerigi', 'miring'],
  },
  {
    id: 'bening', name: 'Selotip Bening', bg: '#d9694a',
    colors: ['#f0dfae', '#f3e8c8', '#eadcb4'], core: '#c9a679',
    height: [0.4, 0.55], coreR: [0.52, 0.66], size: [0.92, 1.0],
    mat: { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06 },
    clear: { transmission: 0.72, thickness: 0.25, ior: 1.3, attenuationColor: '#d9a94a', attenuationDistance: 0.5 },
    relief: 'film', step: 0.007, shadow: 0.32, tips: ['gerigi', 'lurus'],
  },
  {
    id: 'perak', name: 'Lakban Kain Perak', bg: '#e2b23c',
    colors: ['#a4a8ab', '#989da1'], core: '#b08a5c',
    height: [0.7, 0.88], coreR: [0.58, 0.7], size: [0.98, 1.05],
    mat: { roughness: 0.42, metalness: 0.45, clearcoat: 0.15, clearcoatRoughness: 0.4 },
    relief: 'kain', step: 0.01, shadow: 0.45, tips: ['robek', 'miring', 'lurus'],
  },
  {
    id: 'hitam', name: 'Lakban Kain Hitam', bg: '#c9c4d6',
    colors: ['#26272a', '#2b2a2c'], core: '#a9835a',
    height: [0.68, 0.86], coreR: [0.6, 0.72], size: [0.96, 1.04],
    mat: { roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.4 },
    relief: 'kain', step: 0.012, shadow: 0.75, tips: ['robek', 'lurus'],
  },
  {
    id: 'listrik', name: 'Isolasi Listrik', bg: '#dfe3df',
    colors: ['#c3241f', '#1d57a8', '#e0b416', '#1d7f4b'], core: '#e9e6dd',
    height: [0.46, 0.62], coreR: [0.48, 0.6], size: [0.88, 0.96],
    mat: { roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.25 },
    relief: 'karet', step: 0.009, shadow: 0.42, tips: ['lurus', 'melar', 'miring'],
  },
  {
    id: 'kertas', name: 'Lakban Kertas', bg: '#3f7f78',
    colors: ['#e0cf9c', '#dcc88f', '#d9cba6'], core: '#b79266',
    height: [0.42, 0.62], coreR: [0.62, 0.74], size: [0.96, 1.05],
    mat: { roughness: 0.85 },
    relief: 'krep', step: 0.01, shadow: 0.42, tips: ['robek', 'lurus', 'miring'],
  },
  {
    id: 'fragile', name: 'Lakban Fragile', bg: '#8fb79a',
    colors: ['#f1eee6'], ink: '#cf2a20', core: '#b99468',
    height: [0.82, 0.96], coreR: [0.6, 0.72], size: [0.98, 1.05],
    mat: { roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 },
    relief: 'film', print: 'fragile', step: 0.008, shadow: 0.34, tips: ['gerigi', 'lurus', 'miring'],
  },
  {
    id: 'lantai', name: 'Lakban Lantai', bg: '#7f9fce',
    colors: ['#e9b90f'], ink: '#1d1d1f', core: '#b08a5c',
    height: [0.66, 0.84], coreR: [0.58, 0.7], size: [0.96, 1.04],
    mat: { roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.2 },
    relief: 'karet', print: 'garis', step: 0.009, shadow: 0.5, tips: ['lurus', 'miring', 'melar'],
  },
]
