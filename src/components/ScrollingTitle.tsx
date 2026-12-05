import { keyframes } from '@emotion/react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

const scrollTitle = keyframes`
  0%, 15% { transform: translateX(0); }
  50%, 65% { transform: translateX(calc(0px - var(--title-overflow))); }
  100% { transform: translateX(0); }
`;

/** A title stays still when it fits, otherwise it slowly travels to each end. */
export function ScrollingTitle({ title }: { title: string }) {
  const viewportRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(0);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const text = textRef.current;
    if (!viewport || !text) return;
    const measure = () => setOverflow(Math.max(0, text.scrollWidth - viewport.clientWidth));
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(viewport);
    observer?.observe(text);
    window.addEventListener('resize', measure);
    document.fonts?.addEventListener('loadingdone', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      document.fonts?.removeEventListener('loadingdone', measure);
    };
  }, [title]);

  const duration = Math.max(8, (overflow * 2) / 25 / 0.7);
  return (
    <Box
      component="span"
      ref={viewportRef}
      title={title}
      sx={{ minWidth: 0, flex: 1, overflow: 'hidden', whiteSpace: 'nowrap' }}
    >
      <Typography
        component="span"
        ref={textRef}
        style={{ '--title-overflow': `${overflow}px` } as CSSProperties}
        sx={{
          display: 'inline-block',
          whiteSpace: 'nowrap',
          animation: overflow ? `${scrollTitle} ${duration}s ease-in-out infinite` : 'none',
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
        }}
      >
        {title}
      </Typography>
    </Box>
  );
}
