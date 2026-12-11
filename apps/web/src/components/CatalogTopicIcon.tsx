// A single outline vocabulary, using subject names rather than curriculum positions.
export function CatalogTopicIcon({ subject }: { subject: string }) {
  const name = subject.toLowerCase()
  let path = 'M4 5h16v14H4z M8 9l3 3-3 3 M14 15h3'
  if (/data|sql|database|hash/.test(name)) path = 'M4 6c0-4 16-4 16 0s-16 4-16 0 M4 6v12c0 4 16 4 16 0V6 M4 12c0 4 16 4 16 0'
  else if (/loop|iteration|async/.test(name)) path = 'M20 7v5h-5 M4 17v-5h5 M6 7a7 7 0 0 1 12-1l2 3 M4 15l2 3a7 7 0 0 0 12-1'
  else if (/decision|branch|pointer/.test(name)) path = 'M6 3v18 M6 12h6a6 6 0 0 0 6-6V3 M15 6l3-3 3 3'
  else if (/array|object|structure/.test(name)) path = 'M8 4H4v16h4 M16 4h4v16h-4 M9 12h6'
  else if (/variable|function|scope|closure/.test(name)) path = 'M9 3H7v6l-3 3 3 3v6h2 M15 3h2v6l3 3-3 3v6h-2'
  else if (/value|type|operator|number|math/.test(name)) path = 'M9 3 7 21 M17 3l-2 18 M4 9h17 M3 15h17'
  else if (/test|error|debug/.test(name)) path = 'M9 3h6 M10 3v6l-6 10a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2L14 9V3 M8 15h8'
  else if (/web|dom|browser|http|api/.test(name)) path = 'M3 4h18v16H3z M3 9h18 M6 6.5h.01 M9 6.5h.01'
  else if (/design|composition|architecture/.test(name)) path = 'M9 3h6v6H9z M3 15h6v6H3z M15 15h6v6h-6z M12 9v3 M6 15v-3h12v3'
  else if (/algorithm|performance|complexity/.test(name)) path = 'M4 3v18h17 M8 16l4-6 4 3 5-8'
  else if (/knowledge|concept|article/.test(name)) path = 'M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1v15'
  return <svg className="catalog-topic-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
}
