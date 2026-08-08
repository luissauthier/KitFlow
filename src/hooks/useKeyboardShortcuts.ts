import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

/**
 * Global shortcuts:
 * - `/` focus search
 * - `n` new order
 * - `g` then `d/o/m/t/f/r/s` go to pages
 */
export function useKeyboardShortcuts(onFocusSearch?: () => void) {
  const navigate = useNavigate();

  useEffect(() => {
    let pendingGo = false;
    let goTimer: number | undefined;

    const resetGo = () => {
      pendingGo = false;
      if (goTimer) window.clearTimeout(goTimer);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;

      const key = event.key.toLowerCase();

      if (pendingGo) {
        resetGo();
        const routes: Record<string, string> = {
          d: '/dashboard',
          o: '/orders',
          b: '/orders/board',
          m: '/malharias',
          t: '/teams',
          f: '/finance',
          r: '/reports',
          s: '/settings',
          n: '/orders/new',
        };
        const href = routes[key];
        if (href) {
          event.preventDefault();
          navigate(href);
        }
        return;
      }

      if (key === '/') {
        event.preventDefault();
        onFocusSearch?.();
        return;
      }

      if (key === 'n') {
        event.preventDefault();
        navigate('/orders/new');
        return;
      }

      if (key === 'g') {
        pendingGo = true;
        goTimer = window.setTimeout(resetGo, 1200);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      resetGo();
    };
  }, [navigate, onFocusSearch]);
}
