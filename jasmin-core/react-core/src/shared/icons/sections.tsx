/**
 * The commissioning section's icon, drawn for this app as Lucide has none like
 * it: three filled dots of different sizes on Lucide's 24-unit grid. It takes
 * the text's colour and is hidden from screen readers, as the section's label
 * beside it names it. The class `section-icon` sizes it; Ant Design's Menu adds
 * its own icon class beside it.
 */
import type { SVGProps } from "react";

/** A full circle as a path, so the dots share one `<path>`. */
function circle(cx: number, cy: number, r: number): string {
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
}

const DOTS = circle(7.4, 14.6, 4.1) + circle(15.3, 8.6, 4.6) + circle(15.8, 18.4, 2.1);

export function CommissioningSectionIcon({
  className,
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className ? `section-icon ${className}` : "section-icon"}
      {...props}
    >
      <path d={DOTS} fill="currentColor" />
    </svg>
  );
}
