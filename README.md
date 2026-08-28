# Pathfinding Visualizer

Draw some walls, drag the start and goal around, and watch BFS, Dijkstra, A* or
greedy best-first search their way across the grid. It's the classic "why do we
bother with heuristics" demo — run BFS and then A* on the same maze and look at
how many fewer cells A* has to touch.

Open `index.html`. That's it, no build.

## What's in here

- **BFS** and **Dijkstra** — on a uniform grid these explore blindly and both
  find a shortest path (Dijkstra is here mostly to make the point that they're
  the same when every step costs 1).
- **A\*** — Dijkstra plus a Manhattan-distance heuristic, so it heads toward the
  goal instead of fanning out in all directions. Still optimal.
- **Greedy best-first** — only the heuristic, no path cost. Fast, but the path
  it finds can be silly. Good for showing what the `g` term in A* buys you.

All four run off the same code path with a small binary heap; the only thing
that changes is the priority function.

## The interesting bit

The `Visualize` run prints how many cells got explored and the final path
length. Try it: on an open grid A* explores a fraction of what BFS does for the
same optimal path.

Everything's in `app.js` — grid, mouse handling, the heap, and the search.
