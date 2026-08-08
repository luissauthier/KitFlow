import { useEffect, useState, type RefObject } from 'react';
import { Menu, Plus, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui';
import { globalSearch, type SearchResult } from '@/services';
import { cn } from '@/utils';

interface HeaderProps {
  title?: string;
  onMenuClick: () => void;
  searchRef?: RefObject<HTMLInputElement | null>;
}

export function Header({ title = 'Painel', onMenuClick, searchRef }: HeaderProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const handle = window.setTimeout(() => {
      void globalSearch(query).then(setResults);
    }, 220);
    return () => window.clearTimeout(handle);
  }, [query]);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-ink-200/70 bg-white/80 px-4 backdrop-blur md:px-6 dark:bg-ink-50/90">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          className="lg:hidden"
          onClick={onMenuClick}
          aria-label="Abrir menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <div className="hidden min-w-0 sm:block">
          <p className="text-xs font-medium tracking-wide text-ink-400 uppercase">Uniformes</p>
          <h2 className="truncate text-sm font-semibold text-ink-900 md:text-base">{title}</h2>
        </div>

        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => window.setTimeout(() => setOpen(false), 150)}
            placeholder="Buscar… (/)"
            className="h-10 w-full rounded-xl border border-ink-200 bg-white pr-3 pl-9 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:bg-ink-100"
          />
          {open && results.length > 0 ? (
            <div className="absolute top-11 z-50 w-full overflow-hidden rounded-xl border border-ink-200 bg-white shadow-lg dark:bg-ink-50">
              {results.map((result) => (
                <button
                  key={`${result.kind}-${result.id}`}
                  type="button"
                  className={cn('flex w-full flex-col px-3 py-2 text-left hover:bg-ink-50')}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    navigate(result.href);
                    setQuery('');
                    setResults([]);
                    setOpen(false);
                  }}
                >
                  <span className="text-sm font-medium text-ink-900">{result.title}</span>
                  <span className="text-xs text-ink-500">
                    {result.kind} · {result.subtitle}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <Button
        size="sm"
        leftIcon={<Plus className="h-4 w-4" />}
        onClick={() => navigate('/orders/new')}
      >
        <span className="hidden sm:inline">Novo pedido</span>
        <span className="sm:hidden">Novo</span>
      </Button>
    </header>
  );
}
