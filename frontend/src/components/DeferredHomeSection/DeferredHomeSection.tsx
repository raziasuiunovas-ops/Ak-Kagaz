import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useCompactViewport } from '@/hooks/useCompactViewport';

interface Props {
  children: ReactNode;
  estimatedHeight: number;
  title?: string;
}

// Mount a section shortly before it enters the viewport. Once mounted it stays
// mounted, so scrolling back never hides content or resets card interactions.
export function DeferredHomeSection({ children, estimatedHeight, title }: Props) {
  const compact = useCompactViewport();
  const element = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!compact || mounted) return;
    if (!('IntersectionObserver' in window) || !element.current) {
      setMounted(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setMounted(true);
        observer.disconnect();
      }
    }, { rootMargin: '900px 0px' });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [compact, mounted]);

  return <div ref={element} data-home-progressive="true"
    style={compact && !mounted ? { minHeight: estimatedHeight } : undefined}>
    {(!compact || mounted) ? children : (
      <div aria-hidden="true" style={{ padding: '1.5rem 1rem', color: 'var(--color-text-primary)' }}>
        {title && <div style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '1rem' }}>{title}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem' }}>
          {Array.from({ length: estimatedHeight < 400 ? 2 : 4 }, (_, index) => (
            <div key={index} style={{
              height: '12rem',
              border: '1px solid var(--color-border)',
              borderRadius: '1rem',
              background: 'var(--color-surface-elevated)',
              opacity: 0.58,
            }} />
          ))}
        </div>
      </div>
    )}
  </div>;
}
