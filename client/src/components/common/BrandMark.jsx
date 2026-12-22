export function BrandMark({ size = 28, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="flowboard-mark-grad"
          x1="0"
          y1="0"
          x2="32"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0f766e" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#flowboard-mark-grad)" />
      <rect x="7" y="8" width="4.5" height="16" rx="1.5" fill="#ffffff" />
      <rect x="13.75" y="8" width="4.5" height="11" rx="1.5" fill="#ffffff" fillOpacity="0.9" />
      <rect x="20.5" y="8" width="4.5" height="6.5" rx="1.5" fill="#ffffff" fillOpacity="0.72" />
    </svg>
  );
}
