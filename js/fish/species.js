// The community. length = standard length in dm (of males where the sexes differ; female = her length as a fraction of it). zone = preferred height band as a fraction of the water column.
// Behaviour numbers: cruise/burst in body lengths per second; school 0..1 cohesion; space = personal distance in body lengths.
// flee = peak escape speed of the big cichlids, which cruise and squabble far below what a fast start can do.
export const SPECIES = [
  { id: 'cardinal', common: 'Cardinal tetra', latin: 'Paracheirodon axelrodi', count: 110, length: .32, var: .12, zone: [.22, .62], mode: 'school', cruise: 1.6, burst: 9, school: .85, space: 1.5, beat: 5.2, glide: .55 },
  { id: 'rummynose', common: 'Rummy-nose tetra', latin: 'Petitella bleheri', count: 34, length: .40, var: .08, zone: [.3, .66], mode: 'school', cruise: 2.4, burst: 9, school: 1, space: 1.25, beat: 5, glide: .35 },
  { id: 'hatchetfish', common: 'Marbled hatchetfish', latin: 'Carnegiella strigata', count: 14, length: .33, var: .08, zone: [.9, .965], mode: 'surface', cruise: .5, burst: 12, school: .6, space: 2, beat: 4, glide: .6 },
  { id: 'pencilfish', common: 'Brown pencilfish', latin: 'Nannostomus eques', count: 14, length: .34, var: .08, zone: [.68, .92], mode: 'hover', cruise: .6, burst: 8, school: .5, space: 2.2, beat: 4, glide: .6, pitch: .6 },
  { id: 'corydoras', common: "Adolfo's cory", latin: 'Hoplisoma adolfoi', count: 16, length: .46, var: .1, zone: [0, .04], mode: 'bottom', cruise: 1.3, burst: 7, school: .6, space: 1.2, beat: 5, glide: .3 },
  { id: 'angelfish', common: 'Angelfish', latin: 'Pterophyllum scalare', count: 4, length: .95, var: .18, zone: [.38, .8], mode: 'cruise', cruise: .45, burst: 4, flee: 10.5, school: .35, space: 1.6, beat: 1.7, glide: .5 },
  { id: 'discus', common: 'Heckel discus', latin: 'Symphysodon discus', count: 5, length: 1.2, var: .12, zone: [.25, .62], mode: 'cruise', cruise: .3, burst: 3, flee: 7.5, school: .5, space: 1.2, beat: 1.3, glide: .45 },
  { id: 'apistogramma', common: "Agassiz's dwarf cichlid", latin: 'Apistogramma agassizii', count: 6, length: .65, female: .646, var: .1, zone: [.02, .14], mode: 'territory', cruise: .7, burst: 7, school: 0, space: 5, beat: 3, glide: .5 },
  { id: 'ancistrus', common: 'Bristlenose pleco', latin: 'Ancistrus dolichopterus', count: 4, length: .85, female: .875, var: .15, zone: [0, .7], mode: 'graze', cruise: .5, burst: 5, school: 0, space: 5, beat: 2.4, glide: .4 },
  { id: 'festivum', common: 'Festive cichlid', latin: 'Mesonauta insignis', count: 4, length: .95, var: .12, zone: [.35, .75], mode: 'cruise', cruise: .5, burst: 5, flee: 9.5, school: .45, space: 1.6, beat: 1.9, glide: .5 },
];
export const byId = Object.fromEntries(SPECIES.map(s => [s.id, s]));
