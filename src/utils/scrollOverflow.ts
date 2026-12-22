export function scrollOverflowState(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  threshold = 2
) {
  return {
    canScrollUp: scrollTop > threshold,
    canScrollDown: scrollTop + clientHeight < scrollHeight - threshold,
  };
}
