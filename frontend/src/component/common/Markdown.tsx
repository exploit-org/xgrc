import { useMemo } from 'preact/hooks';
import { parseMarkdown, type Block, type Inline } from '../../util/markdown.ts';
import { Link } from './Link.tsx';

const FIRST_HEADINGS = 2;

/** Text of a policy that anybody could have written. Only known parts become elements. */
export function Markdown({ source }: { readonly source: string }) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);

  return (
    <div class="markdown">
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </div>
  );
}

/** What a policy and a guide show in the same way. */
export function BlockView({ block }: { readonly block: Block }) {
  switch (block.kind) {
    case 'heading':
      return block.level <= FIRST_HEADINGS ? <h3>{inline(block.children)}</h3> : <h4>{inline(block.children)}</h4>;
    case 'paragraph':
      return <p>{inline(block.children)}</p>;
    case 'quote':
      return <blockquote>{inline(block.children)}</blockquote>;
    case 'code':
      return (
        <pre>
          <code>{block.text}</code>
        </pre>
      );
    case 'line':
      return <hr />;
    case 'list': {
      const items = block.items.map((item, index) => <li key={index}>{inline(item)}</li>);

      return block.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    // Only a guide has them.
    case 'table':
    case 'steps':
      return null;
  }
}

export function inline(parts: readonly Inline[]) {
  return parts.map((part, index) => <InlineView key={index} part={part} />);
}

function InlineView({ part }: { readonly part: Inline }) {
  switch (part.kind) {
    case 'text':
      return <>{part.text}</>;
    case 'code':
      return <code>{part.text}</code>;
    case 'strong':
      return <strong>{inline(part.children)}</strong>;
    case 'emphasis':
      return <em>{inline(part.children)}</em>;
    case 'link':
      // Only a guide leads to other pages here, and to files that come with it.
      if (part.href.startsWith('/guide/')) return <Link to={part.href}>{inline(part.children)}</Link>;
      if (part.href.startsWith('/'))
        return (
          <a href={part.href} download>
            {inline(part.children)}
          </a>
        );

      return (
        <a href={part.href} target="_blank" rel="noopener noreferrer nofollow">
          {inline(part.children)}
        </a>
      );
  }
}
