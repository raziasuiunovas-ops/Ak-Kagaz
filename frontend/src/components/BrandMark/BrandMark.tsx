export function BrandMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <rect x="1" y="1" width="46" height="46" rx="13" fill="#245679" />
      <path d="M12 12v24h5V25l11 11h7L22 22l12-10h-7L17 21v-9z" fill="#fff" />
      <path d="M34 26h5v10h-5z" fill="#f07828" />
    </svg>
  );
}
