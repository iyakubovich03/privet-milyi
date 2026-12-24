// One Euro filter (Casiez, Roussel, Vogel 2012): smooths jitter when still, follows fast motion with little lag.
const alpha = (cutoff, dt) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));

export function createOneEuro({ minCutoff = 1, beta = 0, dCutoff = 1 } = {}) {
  let xPrev = null, dxPrev = 0, tPrev = 0;
  return (x, t) => {
    if (xPrev === null) { xPrev = x; tPrev = t; return x; }
    const dt = t - tPrev;
    if (dt <= 0) return xPrev;
    const dx = dxPrev + alpha(dCutoff, dt) * ((x - xPrev) / dt - dxPrev);
    const y = xPrev + alpha(minCutoff + beta * Math.abs(dx), dt) * (x - xPrev);
    xPrev = y; dxPrev = dx; tPrev = t;
    return y;
  };
}

// One filter per coordinate per landmark index.
export function createPointsFilter(opts) {
  let filters = [];
  return (pts, t) => {
    if (filters.length !== pts.length) filters = pts.map(() => [createOneEuro(opts), createOneEuro(opts), createOneEuro(opts)]);
    return pts.map((p, i) => ({ x: filters[i][0](p.x, t), y: filters[i][1](p.y, t), z: filters[i][2](p.z ?? 0, t) }));
  };
}
