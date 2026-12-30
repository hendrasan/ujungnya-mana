// Satu entri = satu jenis selotip. Angka panjang relatif terhadap jari-jari gulungan (1).
// height/core/size: [min, max], dipilih acak per seed.
// step: tebal ujung (makin besar makin gampang terlihat). shadow: gelap garis di tepi ujung.
// tips: bentuk ujung yang mungkin, lihat makeTip di tape.js.
// relief: tekstur permukaan yang dilukis di tape.js.
export const VARIANTS = [
  {
    id: 'coklat', name: 'Lakban Coklat', bg: '#9fc3d4',
    colors: ['#a8713a', '#9c6430', '#b07c45'], core: '#b99468',
    height: [0.82, 1.0], coreR: [0.6, 0.72], size: [0.98, 1.05],
    mat: { roughness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.12 },
    relief: 'film', step: 0.0037, shadow: 0.144, tips: ['miring', 'gerigi', 'lengkung', 'cuil', 'lancip', 'lurus'],
  },
  {
    id: 'bening', name: 'Selotip Bening', bg: '#d9694a',
    colors: ['#f0dfae', '#f3e8c8', '#eadcb4'], core: '#c9a679',
    height: [0.4, 0.55], coreR: [0.52, 0.66], size: [0.92, 1.0],
    mat: { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06 },
    clear: { transmission: 0.72, thickness: 0.25, ior: 1.3, attenuationColor: '#d9a94a', attenuationDistance: 0.5 },
    relief: 'film', step: 0.0037, shadow: 0.144, tips: ['miring', 'gerigi', 'lengkung', 'cuil', 'lancip', 'lurus'],
  },
  {
    id: 'perak', name: 'Lakban Kain Perak', bg: '#e2b23c',
    colors: ['#a4a8ab', '#989da1'], core: '#b08a5c',
    height: [0.7, 0.88], coreR: [0.58, 0.7], size: [0.98, 1.05],
    mat: { roughness: 0.42, metalness: 0.45, clearcoat: 0.15, clearcoatRoughness: 0.4 },
    relief: 'kain', step: 0.0045, shadow: 0.122, tips: ['robek', 'robek', 'miring', 'ombak', 'cuil', 'lurus'],
  },
  {
    id: 'hitam', name: 'Lakban Kain Hitam', bg: '#c9c4d6',
    colors: ['#26272a', '#2b2a2c'], core: '#a9835a',
    height: [0.68, 0.86], coreR: [0.6, 0.72], size: [0.96, 1.04],
    mat: { roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.4 },
    relief: 'kain', step: 0.0067, shadow: 0.504, tips: ['robek', 'robek', 'miring', 'ombak', 'cuil', 'lurus'],
  },
  {
    id: 'listrik', name: 'Isolasi Listrik', bg: '#dfe3df',
    colors: ['#c3241f', '#1d57a8', '#e0b416', '#1d7f4b'], core: '#e9e6dd',
    height: [0.46, 0.62], coreR: [0.48, 0.6], size: [0.88, 0.96],
    mat: { roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.25 },
    relief: 'karet', step: 0.0045, shadow: 0.13, tips: ['melar', 'miring', 'lengkung', 'ombak', 'cuil', 'lurus'],
  },
  {
    id: 'kertas', name: 'Lakban Kertas', bg: '#3f7f78',
    colors: ['#e0cf9c', '#dcc88f', '#d9cba6'], core: '#b79266',
    height: [0.42, 0.62], coreR: [0.62, 0.74], size: [0.96, 1.05],
    mat: { roughness: 0.85 },
    relief: 'krep', step: 0.0045, shadow: 0.094, tips: ['robek', 'robek', 'miring', 'ombak', 'cuil', 'lurus'],
  },
  {
    id: 'fragile', name: 'Lakban Fragile', bg: '#8fb79a',
    colors: ['#f1eee6'], ink: '#cf2a20', core: '#b99468',
    height: [0.82, 0.96], coreR: [0.6, 0.72], size: [0.98, 1.05],
    mat: { roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 },
    relief: 'film', print: 'teks', text: ['FRAGILE', 'JANGAN DIBANTING YA KAK'], step: 0.0037, shadow: 0.122, tips: ['miring', 'gerigi', 'lengkung', 'cuil', 'lancip', 'lurus'],
  },
  {
    id: 'lantai', name: 'Lakban Lantai', bg: '#7f9fce',
    colors: ['#e9b90f'], ink: '#1d1d1f', core: '#b08a5c',
    height: [0.66, 0.84], coreR: [0.58, 0.7], size: [0.96, 1.04],
    mat: { roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.2 },
    relief: 'karet', print: 'garis', step: 0.0045, shadow: 0.202, tips: ['melar', 'miring', 'lengkung', 'ombak', 'cuil', 'lurus'],
  },
  {
    id: 'aluminium', name: 'Lakban Aluminium', bg: '#b5524f',
    colors: ['#c9ccce', '#c2c4c4'], core: '#b08a5c',
    height: [0.6, 0.8], coreR: [0.6, 0.72], size: [0.96, 1.04],
    mat: { roughness: 0.27, metalness: 0.9 },
    relief: 'foil', step: 0.0045, shadow: 0.18, tips: ['robek', 'miring', 'ombak', 'cuil', 'lancip', 'lurus'],
  },
  {
    id: 'sealtape', name: 'Seal Tape Pipa', bg: '#4f8fb8',
    colors: ['#f3f4f2'], core: '#2f63b5',
    height: [0.38, 0.48], coreR: [0.42, 0.52], size: [0.84, 0.92],
    mat: { roughness: 0.55 },
    relief: 'karet', step: 0.0037, shadow: 0.086, tips: ['melar', 'miring', 'lengkung', 'ombak', 'cuil', 'lurus'],
  },
  {
    id: 'doubletape', name: 'Double Tape Busa', bg: '#e6a9a0',
    colors: ['#2f8f4e', '#c8372d'], core: '#c9a679',
    height: [0.4, 0.56], coreR: [0.56, 0.68], size: [0.92, 1.02],
    mat: { roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.3 },
    relief: 'film', step: 0.0053, shadow: 0.13, tips: ['miring', 'gerigi', 'lengkung', 'cuil', 'lancip', 'lurus'],
  },
  {
    id: 'olshop', name: 'Lakban Olshop', bg: '#f0c9a8',
    colors: ['#e8467f', '#7a4bc4'], ink: '#fff6f8', core: '#b99468',
    height: [0.8, 0.96], coreR: [0.6, 0.72], size: [0.98, 1.05],
    mat: { roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 },
    relief: 'film', print: 'teks', text: ['MAKASIH KAK', 'WAJIB VIDEO UNBOXING'],
    step: 0.0037, shadow: 0.144, tips: ['miring', 'gerigi', 'lengkung', 'cuil', 'lancip', 'lurus'],
  },
  {
    id: 'kado', name: 'Selotip Kado', bg: '#e8c65a',
    colors: ['#8ccabb', '#f2a7b0', '#a9b8e6'], ink: '#fffaf0', core: '#efe9dd',
    height: [0.42, 0.56], coreR: [0.6, 0.72], size: [0.9, 1.0],
    mat: { roughness: 0.6 },
    relief: 'karet', print: 'titik', step: 0.0045, shadow: 0.115, tips: ['melar', 'miring', 'lengkung', 'ombak', 'cuil', 'lurus'],
  },
  {
    id: 'batik', name: 'Selotip Batik Kawung', bg: '#8d9f78',
    colors: ['#5a3018', '#223a5e'], ink: '#ecd9ae', accent: '#8a4f22', core: '#c9a679',
    height: [0.58, 0.74], coreR: [0.6, 0.72], size: [0.94, 1.03],
    mat: { roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5 },
    relief: 'karet', print: 'kawung', step: 0.0045, shadow: 0.173, tips: ['melar', 'miring', 'lengkung', 'ombak', 'cuil', 'lurus'],
  },
]
