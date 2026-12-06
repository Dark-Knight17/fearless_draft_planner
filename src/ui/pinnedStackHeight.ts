export function publishedPinnedStackHeight(
  position: string,
  height: number,
): number {
  return position === 'sticky' && height > 0 ? Math.ceil(height) : 0
}
