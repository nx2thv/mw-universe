/** Sprite left positions, measured in CSS pixels; artwork is never mirrored. */
export function chooseSleepSide(
  sleeperX: number,
  visitorX: number,
  spriteWidth: number,
  viewportWidth: number,
  leftBoundary = 20,
) {
  const padding = 20;
  // The reference pose overlaps their silhouettes; separate full-width sprites
  // leave a gap even after their heads lean toward one another.
  const separation = spriteWidth * .58;
  const canSitLeft = sleeperX - separation >= leftBoundary;
  const canSitRight = sleeperX + separation + spriteWidth <= viewportWidth - padding;
  const side = canSitLeft && (!canSitRight || visitorX < sleeperX) ? -1 : 1;
  return {
    visitorX: Math.max(leftBoundary, Math.min(viewportWidth - padding - spriteWidth, sleeperX + side * separation)),
    partnerSide: side === 1 ? "left" : "right",
    sleeperLean: side * 8,
    visitorLean: side * -8,
  };
}
