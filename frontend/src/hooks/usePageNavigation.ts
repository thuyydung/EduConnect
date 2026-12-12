import { useRef, useState } from 'react';

export function usePageNavigation<T>(initialPage: T, keyOf: (page: T) => string = page => String(page)) {
  const [page, setPage] = useState(initialPage);
  const initialPageRef = useRef(initialPage);
  const currentPageRef = useRef(initialPage);
  const historyRef = useRef<T[]>([]);

  function navigate(nextPage: T) {
    if (keyOf(currentPageRef.current) === keyOf(nextPage)) return;
    historyRef.current.push(currentPageRef.current);
    currentPageRef.current = nextPage;
    setPage(nextPage);
  }

  function goBack() {
    const previousPage = historyRef.current.pop() ?? initialPageRef.current;
    if (keyOf(currentPageRef.current) === keyOf(previousPage)) return;
    currentPageRef.current = previousPage;
    setPage(previousPage);
  }

  function reset(nextPage: T = initialPageRef.current) {
    historyRef.current = [];
    currentPageRef.current = nextPage;
    setPage(nextPage);
  }

  const canGoBack = historyRef.current.length > 0 || keyOf(page) !== keyOf(initialPageRef.current);
  return { page, navigate, goBack, reset, canGoBack };
}
