import {MarkdownIt, katex, hljs} from './chat-vendor.js';

const md = new MarkdownIt({
  html: false, breaks: true,
  highlight(code, language) {
    if (!language || !hljs.getLanguage(language) || code.length > 50000) return '';
    return hljs.highlight(code, {language, ignoreIllegals:true}).value;
  }
});
// Don't let a response initiate network requests or trigger local API calls.
md.disable('image');
md.validateLink = url => /^https?:\/\//i.test(url);
md.renderer.rules.link_open = (tokens,i,options,env,self) => {
  tokens[i].attrSet('target','_blank');
  tokens[i].attrSet('rel','noopener noreferrer');
  return self.renderToken(tokens,i,options);
};

// Parse math before Markdown escapes, keeping backticks and fenced code literal.
md.inline.ruler.before('escape','math',(state,silent)=>{
  const {src,pos} = state;
  const pair = src.slice(pos,pos+2);
  const close = pair==='\\[' ? '\\]' : pair==='\\(' ? '\\)' : pair==='$$' ? '$$' : src[pos]==='$' ? '$' : '';
  if (!close || (close==='$' && /\s/.test(src[pos+1]))) return false;
  const start = pos+close.length;
  let end = src.indexOf(close,start);
  while (end>=0 && src[end-1]==='\\' && src[end-2]!=='\\') end=src.indexOf(close,end+close.length);
  if (end<=start || end>=state.posMax) return false;
  const tex=src.slice(start,end);
  if (close==='$' && (/\s$|\n/.test(tex) || /\d/.test(src[end+1]))) return false;
  if (!silent) {
    const token=state.push('math','',0);
    token.content=tex;
    token.markup=src.slice(pos,end+close.length);
    token.block=close==='$$' || pair==='\\[';
  }
  state.pos=end+close.length;
  return true;
});
md.renderer.rules.math = (tokens,i)=>{
  const token=tokens[i];
  try {
    return katex.renderToString(token.content,{output:'mathml',displayMode:token.block,
      trust:false, maxSize:20, maxExpand:500, strict:'ignore'});
  } catch {
    return md.utils.escapeHtml(token.markup);
  }
};

export function formatReply(text) {
  try { return md.render(text); }
  catch { return md.utils.escapeHtml(String(text)); }
}

// Extract text from tokens only. Never render HTML from the speech parser.
const plain = new MarkdownIt({html:true}).disable('html_block');

export function cleanMarkdown(source) {
  function inline(tokens) {
    return tokens.map(token=>{
      switch (token.type) {
        case 'text': case 'code_inline': return token.content;
        case 'image': return inline(token.children || []);
        case 'softbreak': case 'hardbreak': return '\n';
        case 'html_inline': return /^<\/?(?:br|p|div|li|hr)\b/i.test(token.content) ? '\n' : '';
        default: return '';
      }
    }).join('');
  }
  const lines=[];
  let row;
  for (const token of plain.parse(source,{})) {
    if (token.type==='tr_open') row=[];
    if (token.type==='tr_close') {
      lines.push(row.join(', '));
      row=undefined;
    }
    if (token.type==='inline') {
      const text=inline(token.children).trim();
      if (row) row.push(text);
      else if (text) lines.push(text);
    }
    if (token.type==='code_block' || token.type==='fence') lines.push(token.content.trimEnd());
  }
  return lines.join('\n').trim();
}
