import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../../components/ui/controls";

export function Pagination({ page, pages, change }: { page: number; pages: number; change: (n: number) => void }) {
  if (pages <= 1) return null;
  const center = Math.max(3, Math.min(page, pages - 2));
  const numbers = Array.from({ length: pages }, (_, i) => i + 1)
    .filter(n => n === 1 || n === pages || Math.abs(n - center) <= 1);
  return (
    <nav className="vocabulary-pagination" aria-label="Vocabulary pages">
      <Button aria-label="Previous page" disabled={page === 1} onClick={() => change(page - 1)}><ChevronLeft size={17} /></Button>
      {numbers.map((n, i) => (
        <span key={n}>
          {n > (numbers[i - 1] ?? 0) + 1 && <span aria-hidden>…</span>}
          <Button aria-label={`Page ${n}`} aria-current={page === n ? "page" : undefined} onClick={() => change(n)}>{n}</Button>
        </span>
      ))}
      <Button aria-label="Next page" disabled={page === pages} onClick={() => change(page + 1)}><ChevronRight size={17} /></Button>
    </nav>
  );
}
