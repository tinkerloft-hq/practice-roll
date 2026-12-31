/** Whether this looks like a computer with a graphics card the splitter can use. Phones run out of memory. */
export const canSplitHere = async () => {
  if (!("gpu" in navigator) || !matchMedia("(pointer: fine)").matches) return false;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- not in the DOM types yet
  const { gpu } = navigator as unknown as {
    gpu: { requestAdapter: () => Promise<{ info?: { isFallbackAdapter?: boolean } } | null> };
  };
  try {
    const card = await gpu.requestAdapter();
    // A browser without a card can pretend to have one, which would take hours.
    return card !== null && card.info?.isFallbackAdapter !== true;
  } catch {
    return false;
  }
};
