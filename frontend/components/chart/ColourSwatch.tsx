/**
 * One wool colour. It is a small picture, not a CSS background, because phones
 * that force dark mode darken backgrounds and would show the wrong colour.
 */
export function ColourSwatch({ hex, className, widthPercent }: {
  hex: string;
  className?: string;
  /** For the colour bar: how much of the row this colour fills. */
  widthPercent?: number;
}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" preserveAspectRatio="none" viewBox="0 0 8 8"><rect width="8" height="8" fill="${hex}"/></svg>`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a tiny inline picture, nothing to download
    <img
      src={`data:image/svg+xml,${encodeURIComponent(svg)}`}
      alt=""
      aria-hidden="true"
      className={className}
      style={widthPercent === undefined ? undefined : { width: `${widthPercent}%` }}
    />
  );
}
