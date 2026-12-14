interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'h-7 w-7' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ss-brand-grad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#ss-brand-grad)" />
      <path
        d="M8.5 10.75C8.5 9.7835 9.2835 9 10.25 9H15.25V22.5H10.25C9.2835 22.5 8.5 21.7165 8.5 20.75V10.75Z"
        fill="white"
        fillOpacity="0.96"
      />
      <path
        d="M23.5 10.75C23.5 9.7835 22.7165 9 21.75 9H16.75V22.5H21.75C22.7165 22.5 23.5 21.7165 23.5 20.75V10.75Z"
        fill="white"
        fillOpacity="0.78"
      />
    </svg>
  );
}
