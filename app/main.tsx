import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, BookOpen, PanelsTopLeft, Workflow } from 'lucide-react';
import Workspace from './Workspace';
import './style.css';
import './records.css';

const Documents = lazy(() => import('./Documents'));
const pages = [
  { id: 'workspace', label: 'Workspace', icon: PanelsTopLeft },
  { id: 'brief', label: 'Product brief', icon: BookOpen },
  { id: 'architecture', label: 'Architecture', icon: Workflow },
] as const;

function currentPage() {
  const [id, section] = location.hash.slice(1).split('/');
  const page = pages.find(p => p.id === id) ?? pages[0];
  return { ...page, section };
}

function App() {
  const [page, setPage] = useState(currentPage);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    function navigate() {
      setPage(currentPage());
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  useEffect(() => { document.title = page.label + ' | Split Review'; }, [page]);

  return <>
    <a className="skip" href="#content" onClick={event => {
      event.preventDefault();
      main.current?.focus();
    }}>Skip to content</a>
    <header className="brandbar">
      <div className="frame bar">
        <a className="brand" href="#workspace">
          <img src="./split-review.svg" width="30" height="30" alt="" />Split Review
        </a>
        <nav className="page-nav" aria-label="Main navigation">
          {pages.map(({ id, label, icon: Icon }) =>
            <a key={id} href={'#' + id} aria-current={id === page.id ? 'page' : undefined}>
              <Icon size={16} aria-hidden="true" />{label}
            </a>)}
        </nav>
        <a className="repo-link" href="https://github.com/baikjy0215/split-review" target="_blank" rel="noopener noreferrer">
          GitHub <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
    </header>
    <main id="content" className="frame" ref={main} tabIndex={-1}>
      {page.id === 'workspace' ? <Workspace /> :
        <Suspense fallback={<p role="status">Loading document…</p>}><Documents page={page.id} section={page.section} /></Suspense>}
    </main>
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
