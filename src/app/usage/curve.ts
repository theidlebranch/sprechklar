// Equally spaced days. Limit the tangent to the gentler adjacent slope
// and flatten it at extrema so the curve never invents a peak or dip.
export function dailyCurve(points: readonly {x:number; y:number}[]) {
  const slopes = points.map(({y}, i) => {
    const before = points[i-1], after = points[i+1];
    if (!before || !after) return 0;
    const left = y - before.y, right = after.y - y;
    return left * right > 0 ? Math.sign(left) * Math.min(Math.abs(left), Math.abs(right)) : 0;
  });
  return points.map(({x,y}, i) => {
    const prev = points[i-1];
    if (!prev) return `M${x},${y}`;
    const step = (x - prev.x) / 3;
    return `C${prev.x + step},${prev.y + slopes[i-1]! / 3} ${x - step},${y - slopes[i]! / 3} ${x},${y}`;
  }).join(" ");
}
