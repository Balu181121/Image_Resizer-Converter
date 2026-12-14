type BrandProps = {
  href?: string;
  className?: string;
};

export default function Brand({ href = "/", className = "" }: BrandProps) {
  return (
    <a
      className={`brand ${className}`.trim()}
      href={href}
      aria-label="Pixraft home"
    >
      <span className="brand-mark" aria-hidden="true">
        pix
      </span>
      <span className="brand-word" aria-hidden="true">
        raft
      </span>
    </a>
  );
}
