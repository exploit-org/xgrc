import { useEffect, useMemo } from 'preact/hooks';
import type { GuideName } from '../../constant/guides.ts';
import { router } from '../../service/navigation.ts';
import { anchorOf, guideOf, linksOf, plainText } from '../../util/guide.ts';
import { parseGuide, type Block } from '../../util/markdown.ts';
import { useGuide } from '../../util/useGuide.ts';
import { Answer } from '../common/Answer.tsx';
import { CopyButton } from '../common/CopyButton.tsx';
import { BlockView, inline } from '../common/Markdown.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { MissingPage } from './MissingPage.tsx';

/** @param part the heading that a link leads to */
export function GuidePage({ id, part }: { readonly id: string; readonly part: string }) {
  const name = guideOf(id);

  return name ? <Guide key={name} name={name} part={part} /> : <MissingPage />;
}

function Guide({ name, part }: { readonly name: GuideName; readonly part: string }) {
  return <Answer state={useGuide(name)}>{(source) => <GuideText name={name} source={source} part={part} />}</Answer>;
}

function GuideText({ name, source, part }: { readonly name: GuideName; readonly source: string; readonly part: string }) {
  const [title, ...blocks] = useMemo(() => parseGuide(source, linksOf(name)), [source, name]);

  useEffect(() => {
    // Whoever comes back finds the place where they stopped.
    if (part && !router().isReturning()) document.getElementById(part)?.scrollIntoView();
  }, [part]);

  return (
    <>
      <PageTop title={title?.kind === 'heading' ? plainText(title.children) : name} />
      <div class="markdown guide-text">
        <Blocks blocks={blocks} />
      </div>
    </>
  );
}

function Blocks({ blocks }: { readonly blocks: readonly Block[] }) {
  return (
    <>
      {blocks.map((block, index) => (
        <GuideBlock key={index} block={block} />
      ))}
    </>
  );
}

function GuideBlock({ block }: { readonly block: Block }) {
  switch (block.kind) {
    case 'heading': {
      const id = anchorOf(plainText(block.children));

      return block.level <= 2 ? <h2 id={id}>{inline(block.children)}</h2> : <h3 id={id}>{inline(block.children)}</h3>;
    }
    case 'code':
      return (
        <div class="command">
          <code>{block.text}</code>
          <CopyButton value={block.text} />
        </div>
      );
    case 'steps': {
      const items = block.items.map((item, index) => (
        <li key={index}>
          <Blocks blocks={item} />
        </li>
      ));

      return block.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case 'table':
      return (
        <div class="guide-table">
          <table>
            <thead>
              <tr>
                {block.head.map((cell, index) => (
                  <th key={index}>{inline(cell)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, column) => (
                    <td key={column}>{inline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return <BlockView block={block} />;
  }
}
