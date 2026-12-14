import { useEffect } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { marked } from 'marked';
import brief from '../docs/product-brief.md?raw';
import architecture from '../docs/architecture.md?raw';
import backendFlow from '../docs/assets/backend-flow.svg?url&no-inline';
import './documents.css';

// Only repository-authored Markdown is rendered here. Section links use
// the same headings as the GitHub documents.
function render(source: string) {
  const sections: { title: string; id: string }[] = [];
  const html = marked.parse(source, { async: false }).replace(/<h2>([^<]+)<\/h2>/g, (_, title: string) => {
    const id = title.toLowerCase().replace(/[^a-z0-9 ]/g, '').replaceAll(' ', '-');
    sections.push({ title, id });
    return '<h2 tabindex="-1" id="' + id + '">' + title + '</h2>';
  });
  return { html, sections };
}

const documents = {
  brief: render(brief.replace('](architecture.md)', '](#architecture)')),
  architecture: render(architecture
    .replace('](assets/backend-flow.svg)', '](<' + backendFlow + '>)')
    .replace('](../public/evaluation/', '](./evaluation/')),
};

interface Props {
  page: keyof typeof documents;
  section?: string;
}

export default function Documents({ page, section }: Props) {
  const { html, sections } = documents[page];
  useEffect(() => {
    if (!section || !sections.some(item => item.id === section)) return;
    const heading = document.getElementById(section);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView();
  }, [section, sections]);

  return <div className="document-layout">
    <nav aria-label="On this page" className="contents">
      <strong>On this page</strong>
      {sections.map(item => <a key={item.id} href={'#' + page + '/' + item.id}
        aria-current={section === item.id ? 'location' : undefined}>{item.title}</a>)}
      {page === 'architecture' && <a className="diagram-link" href={backendFlow} target="_blank" rel="noopener noreferrer">
        Full-size diagram <ArrowUpRight size={15} aria-hidden="true" />
      </a>}
    </nav>
    <article className="reading" dangerouslySetInnerHTML={{ __html: html }} />
  </div>;
}
