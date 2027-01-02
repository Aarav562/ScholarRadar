/** Brand mark: a globe whose lines of latitude are a radar's rings, with one place picked out. */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <defs>
        <clipPath id="mark-disc"><circle cx="16" cy="16" r="14" /></clipPath>
      </defs>
      <circle cx="16" cy="16" r="14" className="mark-disc" />
      <g clipPath="url(#mark-disc)" className="mark-rings">
        <circle cx="7" cy="25" r="6.5" />
        <circle cx="7" cy="25" r="13" />
        <circle cx="7" cy="25" r="19.5" />
      </g>
      <circle cx="20.8" cy="11.2" r="4" className="mark-place" />
    </svg>
  );
}
