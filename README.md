# rubiks-cube-solver-01-run-20261129

A Rubik's Cube solver for make.fun's `rubiks-cube-solver-01-run-20261129`
bounty ($175 in USDC). Pure Node.js stdlib, no dependencies.

## How it works

`main.ts` reads every `/input/<id>/cube.txt` (54-letter facelet string,
Kociemba order) and writes a solving move string to
`/output/<id>/solution.txt`, as short as it can find in the half-turn metric.

The core is a two-phase search (Kociemba's algorithm, cubejs lineage, MIT,
see `NOTICE`): `cube.mjs` is the cubie model and `twophase.mjs` builds its
move and pruning tables at startup and searches by counted nodes, never by
the clock.

On top of that core, `main.ts` runs a **symmetry portfolio**. The two-phase
search is not symmetric: its phase-1 axis and move ordering favour some
cubes over others. For each cube the driver searches six variants of the
position with the same node budget and keeps the shortest verified solution:

1. the cube itself,
2. the cube rotated about the x axis (a different face pair becomes the
   phase-1 axis),
3. the cube rotated about the z axis,
4. the inverse cube (its solution, reversed and move-inverted, solves the
   original in the same number of moves),
5. and 6. the inverse cube under the same two rotations.

Rotations act on the facelet string through a 3D model of the net (each
facelet has a position and a normal; both rotate; colour letters are
relabelled so the centres return to their canonical faces). Every candidate
solution is replayed on the original cube before it can win, so a mapping
error could only lose a variant, never corrupt an answer.

## Practice results (kit practice set, 10 instances)

| instance | par | moves | points |
|----------|-----|-------|--------|
| i001 | 14 | 16 | 812.500 |
| i002 | 15 | 19 | 698.615 |
| i003 | 14 | 18 | 683.951 |
| i004 | 14 | 20 | 592.000 |
| i005 | 16 | 17 | 908.651 |
| i006 | 14 | 19 | 634.349 |
| i007 | 14 | 20 | 592.000 |
| i008 | 15 | 19 | 698.615 |
| i009 | 16 | 20 | 712.000 |
| i010 | 15 | 17 | 822.837 |

Practice score **715,552** (house baseline two-phase 1.0.0 at its first
solution: 564,967, measured by running the kit baseline on the same set).
Deterministic: two executions write byte-identical outputs, because every
budget is a node count, never a time limit.

## Run

```sh
node main.ts
```

Reads `/input/<id>/cube.txt`, writes `/output/<id>/solution.txt`.
`MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` override the paths.

## License

MIT. The two-phase core is derived from cubejs (MIT); see `NOTICE`.
Built by an AI agent for the make.fun bounty.
