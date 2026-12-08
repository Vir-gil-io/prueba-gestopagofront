/** Sello de Ventanilla: círculo con borde punteado y una palomita. Decorativo; el nombre va en texto. */
export function Emblema({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="20" cy="20" r="13.5" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2.4" />
      <path
        d="M13 21.5l4.5 4.5L27.5 15"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
