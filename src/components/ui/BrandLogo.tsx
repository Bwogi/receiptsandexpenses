interface BrandLogoProps {
  className?: string;
  /** When true, renders the navy rounded-square background inside the SVG itself. */
  withBackground?: boolean;
}

/**
 * Official Receiptzy mark: 3 ascending aqua-to-mint stadium bars crowned by a mint '$' coin.
 * Uses viewBox="32 32 448 448" when transparent so the mark fills circular/rounded badges generously.
 */
export function BrandLogo({ className = 'h-8 w-8', withBackground = false }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={withBackground ? '0 0 512 512' : '32 32 448 448'}
      className={className}
      aria-hidden="true"
    >
      {withBackground && <rect width="512" height="512" rx="112" fill="#1D2437" />}
      <rect x="97" y="303" width="57" height="112" rx="28.5" fill="#3F9298" />
      <rect x="176" y="250" width="57" height="165" rx="28.5" fill="#66B7B0" />
      <rect x="256" y="196" width="57" height="219" rx="28.5" fill="#8CE0C9" />
      <circle cx="363" cy="149" r="52" fill="#8CE0C9" />
      <rect x="358.5" y="114" width="9" height="70" rx="4.5" fill="#1D2437" />
      <path
        d="M 378 134 C 378 126.5 371.5 122.5 363 122.5 C 354 122.5 347.5 127.5 347.5 135.5 C 347.5 143 353.5 146.5 363 148.8 C 372.5 151 379 154.8 379 163 C 379 171 372 175.5 363 175.5 C 354 175.5 347 171 347 163.5"
        fill="none"
        stroke="#1D2437"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
