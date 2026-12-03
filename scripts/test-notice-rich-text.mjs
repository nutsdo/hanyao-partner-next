import assert from 'node:assert/strict';
import test from 'node:test';
import { noticeEditorContent, noticeBodyError, safeNoticeLink, noticeTags, noticeDroppedTags } from '../src/lib/notice-rich-text.mjs';
test('legacy text preserves lines and escapes markup and entities', () => {
  assert.equal(noticeEditorContent('采购 < 5 台\nA&B'), '<p>采购 &lt; 5 台</p><p>A&amp;B</p>');
  assert.equal(noticeEditorContent('<h2>范围</h2><p><strong>设备</strong></p>'), '<h2>范围</h2><p><strong>设备</strong></p>');
});
test('empty rich text and non-visible text cannot be submitted', () => {
  for (const html of ['', '<p></p>', '<p><br></p>', '<p>&nbsp;&#x200b;</p>', '<script>alert(1)</script>']) assert.ok(noticeBodyError(html));
  assert.equal(noticeBodyError('<h2>范围</h2><p>采购设备</p>'), '');
  assert.ok(noticeBodyError('汉'.repeat(33334)));
});
test('only safe link protocols and semantic formatting may render', () => {
  assert.equal(safeNoticeLink('https://example.com/path?q=1'), 'https://example.com/path?q=1');
  assert.equal(safeNoticeLink('mailto:test@example.com'), 'mailto:test@example.com');
  for (const value of ['javascript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,<script>x</script>', '//evil.test', '/relative']) assert.equal(safeNoticeLink(value), null);
  for (const tag of ['p', 'strong', 'h2', 'ul', 'li', 'a']) assert.equal(noticeTags.has(tag), true);
  for (const tag of ['script', 'iframe', 'svg', 'img']) { assert.equal(noticeTags.has(tag), false); assert.equal(noticeDroppedTags.has(tag), true); }
});

test('legacy angle-bracket model identifiers remain literal text', () => {
  assert.equal(noticeEditorContent('型号 <ABC>，占位符 <company>，网址 <https://example.com>'), '<p>型号 &lt;ABC&gt;，占位符 &lt;company&gt;，网址 &lt;https://example.com&gt;</p>');
  assert.equal(noticeEditorContent('规格：A  B\n  两格缩进'), '<p>规格：A  B</p><p>  两格缩进</p>');
});
