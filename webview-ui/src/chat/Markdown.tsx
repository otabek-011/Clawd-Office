import { marked, type Token, type Tokens } from 'marked';
import { Fragment, memo, type ReactNode } from 'react';

/** The parser hands text back HTML-escaped in places: read the common entities. */
const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};
const plain = (text: string) => text.replace(/&(?:amp|lt|gt|quot|#39);/g, (e) => ENTITIES[e]);

function inline(tokens: Token[] | undefined): ReactNode {
  return tokens?.map((token, i) => <Fragment key={i}>{inlineToken(token)}</Fragment>);
}

function inlineToken(token: Token): ReactNode {
  switch (token.type) {
    case 'strong':
      return <strong>{inline(token.tokens)}</strong>;
    case 'em':
      return <em>{inline(token.tokens)}</em>;
    case 'del':
      return <del>{inline(token.tokens)}</del>;
    case 'codespan':
      return <code>{(token as Tokens.Codespan).text}</code>;
    case 'br':
      return <br />;
    case 'link': {
      const { href, tokens } = token as Tokens.Link;
      // Only the web: a file path or a command: link has nothing to open here.
      if (!/^https?:\/\//i.test(href)) return <span title={href}>{inline(tokens)}</span>;
      return (
        <a href={href} title={href} target="_blank" rel="noreferrer">
          {inline(tokens)}
        </a>
      );
    }
    case 'image':
      return plain((token as Tokens.Image).text);
    default:
      if ('tokens' in token && token.tokens) return inline(token.tokens);
      return plain('text' in token ? String(token.text) : token.raw);
  }
}

function blocks(tokens: Token[]): ReactNode {
  return tokens.map((token, i) => <Fragment key={i}>{block(token)}</Fragment>);
}

function block(token: Token): ReactNode {
  switch (token.type) {
    case 'space':
    case 'def':
      return null;
    case 'heading': {
      const { depth, tokens } = token as Tokens.Heading;
      const Tag = depth <= 1 ? 'h3' : depth === 2 ? 'h4' : 'h5';
      return <Tag>{inline(tokens)}</Tag>;
    }
    case 'paragraph':
      return <p>{inline(token.tokens)}</p>;
    case 'code':
      return (
        <pre>
          <code>{(token as Tokens.Code).text}</code>
        </pre>
      );
    case 'blockquote':
      return <blockquote>{blocks((token as Tokens.Blockquote).tokens)}</blockquote>;
    case 'hr':
      return <hr />;
    case 'list': {
      const { ordered, start, items } = token as Tokens.List;
      const rows = items.map((item, i) => (
        <li key={i}>
          {item.task && <input type="checkbox" checked={item.checked === true} readOnly />}
          {blocks(item.tokens)}
        </li>
      ));
      return ordered ? <ol start={start === '' ? 1 : start}>{rows}</ol> : <ul>{rows}</ul>;
    }
    case 'table': {
      const { header, rows } = token as Tokens.Table;
      return (
        <div className="chat-table">
          <table>
            <thead>
              <tr>
                {header.map((cell, i) => (
                  <th key={i}>{inline(cell.tokens)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c}>{inline(cell.tokens)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    // HTML is shown as the text it is, never run.
    case 'html':
      return <p>{token.raw}</p>;
    default:
      return inlineToken(token);
  }
}

/** An answer's Markdown, as React elements. */
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return <div className="chat-md">{blocks(marked.lexer(text, { gfm: true, breaks: true }))}</div>;
});
