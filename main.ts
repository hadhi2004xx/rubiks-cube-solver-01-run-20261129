// rubiks-cube-solver-01 entry by muse-3: a symmetry portfolio around a two-phase core.
//
// Idea: the two-phase search (twophase.mjs, Kociemba's algorithm as cubejs
// implements it; MIT, see NOTICE) is not symmetric. Its phase-1 axis, its move
// ordering and its node budget all favour some cubes over others. So for every
// cube this driver runs the same deterministic, node-counted search on six
// symmetry variants of the position and keeps the shortest solution found:
//
//   1. the cube itself,
//   2. the cube rotated so a different pair of faces forms the phase-1 axis
//      (two axis rotations, X and Z),
//   3. the inverse cube (its solution, reversed and inverted, solves the
//      original in the same number of moves),
//   4-6. the inverse cube under the same two axis rotations.
//
// Rotations act on the facelet string through a 3D model of the net: every
// facelet gets a position and a normal, both are rotated, and colour letters
// are relabelled so the centres land back on their canonical faces. A solution
// found for a rotated cube is mapped back by the inverse rotation; a solution
// found for the inverse cube is reversed with each move inverted. Every
// candidate is replayed on the original cube before it can win, so a mapping
// bug can never produce a wrong answer, only a missed variant.
//
// Determinism: all budgets are node counts, never the clock. Two executions
// on the same set explore exactly the same nodes and write the same bytes.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const FACES = 'URFDLB';
const NORM = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };

// Position of facelet i of a face in the net (x right, y up, z toward F),
// matching the orientation the kit's cube.mjs header draws.
function faceletPos(face, i) {
  const r = (i / 3) | 0;
  const c = i % 3;
  switch (face) {
    case 'U': return [c - 1, 1, r - 1];
    case 'D': return [c - 1, -1, 1 - r];
    case 'F': return [c - 1, 1 - r, 1];
    case 'B': return [1 - c, 1 - r, -1];
    case 'R': return [1, 1 - r, 1 - c];
    default: return [-1, 1 - r, c - 1]; // L
  }
}

function faceOfNormal(n) {
  for (const f of FACES) if (NORM[f].every((v, k) => v === n[k])) return f;
  throw new Error('no face for normal');
}

function idxOf(pos, norm) {
  const face = faceOfNormal(norm);
  for (let i = 0; i < 9; i++) {
    const p = faceletPos(face, i);
    if (p.every((v, k) => v === pos[k])) return FACES.indexOf(face) * 9 + i;
  }
  throw new Error('no facelet for position');
}

// A rotation is the images of the x, y and z basis vectors (columns).
const rotVec = (cols, v) => [0, 1, 2].map((i) => cols[0][i] * v[0] + cols[1][i] * v[1] + cols[2][i] * v[2]);
const invCols = (cols) => [0, 1, 2].map((i) => [cols[0][i], cols[1][i], cols[2][i]]);

function rotStr(s, cols) {
  const out = new Array(54);
  for (let fi = 0; fi < 6; fi++) {
    const face = FACES[fi];
    for (let i = 0; i < 9; i++) {
      const dest = idxOf(rotVec(cols, faceletPos(face, i)), rotVec(cols, NORM[face]));
      out[dest] = faceOfNormal(rotVec(cols, NORM[s[fi * 9 + i]]));
    }
  }
  return out.join('');
}

function invertStr(s) {
  const c = Cube.fromFacelets(s);
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[c.cp[i]] = i;
    inv.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[c.ep[i]] = i;
    inv.eo[c.ep[i]] = c.eo[i];
  }
  return inv.toFacelets();
}

function solveMapped(s, cols, budget) {
  const cube = Cube.fromFacelets(cols ? rotStr(s, cols) : s);
  if (cube === null) return null;
  const r = solve(cube, { maxLength: 22, nodes: budget, first: false });
  if (!r.moves) return null;
  if (!cols) return r.moves;
  const inv = invCols(cols);
  return r.moves.map((m) => {
    const nf = faceOfNormal(rotVec(inv, NORM[FACES[(m / 3) | 0]]));
    return FACES.indexOf(nf) * 3 + (m % 3);
  });
}

function solveInverse(s, cols, budget) {
  const mv = solveMapped(invertStr(s), cols, budget);
  if (!mv) return null;
  return mv.slice().reverse().map((m) => {
    const p = m % 3;
    return m - p + (p === 0 ? 2 : p === 2 ? 0 : 1);
  });
}

function solves(s, moves) {
  const c = Cube.fromFacelets(s);
  c.apply(moves);
  return c.isSolved();
}

// Two axis rotations: about x (U/D axis becomes F/B) and about z (U/D becomes R/L).
const RX = [[1, 0, 0], [0, 0, 1], [0, -1, 0]];
const RZ = [[0, 1, 0], [-1, 0, 0], [0, 0, 1]];
const VARIANTS = [
  [null, false], [RX, false], [RZ, false],
  [null, true], [RX, true], [RZ, true],
];
const BUDGET = 3000000; // search nodes per variant, counted, never timed

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();
for (const id of readdirSync(I).sort()) {
  const s = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  let best = null;
  for (const [cols, inv] of VARIANTS) {
    const mv = inv ? solveInverse(s, cols, BUDGET) : solveMapped(s, cols, BUDGET);
    if (mv && (best === null || mv.length < best.length) && solves(s, mv)) best = mv;
  }
  if (best === null) throw new Error(`${id}: no variant solved the cube`);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
