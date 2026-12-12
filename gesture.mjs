// Normalize pinch distance by palm width in camera pixels.
export function pinchRatio(hand, width, height) {
  const distance = (a, b) => Math.hypot((hand[a].x-hand[b].x)*width, (hand[a].y-hand[b].y)*height);
  return distance(4, 8) / Math.max(1, distance(5, 17));
}
export function nextPinch(closed, ratio) {
  return closed ? ratio < 0.48 : ratio < 0.30;
}
