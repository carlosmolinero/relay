import test from 'node:test';
import assert from 'node:assert/strict';
import {formatReply} from '../src/chat-format.js';

test('chat renders markdown, LaTeX and code independently',()=>{
  const html=formatReply('**hello** $x^2$\n\n\\[\\frac{1}{2}\\]\n\n`$x$`\n\n```js\nconst x=1;\n```');
  for(const tag of ['<strong>hello</strong>','<msup>','<mfrac>','<code>$x$</code>','hljs-keyword']) assert.ok(html.includes(tag),tag);
  assert.match(formatReply('$$a+b$$'),/display="block"/);
});
test('chat treats HTML and active links as text',()=>{
  assert.doesNotMatch(formatReply('<script>alert(1)</script> [bad](javascript:alert(1)) ![a](https://example.com/image)'),/<script|<img|href="javascript:/i);
});
