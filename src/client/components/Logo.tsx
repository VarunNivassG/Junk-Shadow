export const Logo = ({ small = false }: { small?: boolean }) => (
  <div className={small ? 'logo logo-small' : 'logo'} role="img" aria-label="Junk Shadow">
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M9 6h14l7 14H2z" fill="#e8a34e" />
      <path d="M14 20h4l1 13h-6zM7 33h18v4H7z" fill="#76634e" />
      <path d="M26 22l13 7-9 9z" fill="#e8a34e" opacity="0.35" />
    </svg>
    <span aria-hidden="true">
      Junk<em>Shadow</em>
    </span>
  </div>
);
