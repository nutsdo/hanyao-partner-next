"use client";

import { createElement, Fragment, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { isNoticeHTML, safeNoticeLink, noticeTags, noticeDroppedTags } from '@/lib/notice-rich-text.mjs';
import styles from './notice-rich-text.module.css';

function renderNode(node: ChildNode, key: number): ReactNode {
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeType !== 1) return null;
  const element = node as Element;
  const tag = element.tagName.toLowerCase();
  if (noticeDroppedTags.has(tag)) return null;
  const children = Array.from(node.childNodes).map(renderNode);
  if (!noticeTags.has(tag)) return createElement(Fragment, { key }, ...children);
  if (tag === 'a') {
    const href = safeNoticeLink(element.getAttribute('href') || '');
    return createElement(href ? 'a' : 'span', { key, ...(href ? { href, target: '_blank', rel: 'noopener noreferrer' } : {}) }, ...children);
  }
  if (tag === 'br' || tag === 'hr') return createElement(tag, { key });
  if (tag === 'ol') {
    const start = Number(element.getAttribute('start'));
    return createElement(tag, { key, ...(Number.isSafeInteger(start) && start > 0 ? { start } : {}) }, ...children);
  }
  return createElement(tag, { key }, ...children);
}
// Build React nodes from an inert parsed document. Only semantic tags and safe
// link attributes reach the page; HTML, event handlers and styles are not injected.
export default function NoticeBody({ value }: { value: string }) {
  const rich = isNoticeHTML(value);
  const [parsed, setParsed] = useState<{ value: string; nodes: ReactNode }>({ value: '', nodes: null });
  useEffect(() => {
    if (!rich) return;
    const document = new DOMParser().parseFromString(value, 'text/html');
    setParsed({ value, nodes: Array.from(document.body.childNodes).map(renderNode) });
  }, [value, rich]);
  return <div className={styles.content} style={{ whiteSpace: rich ? 'normal' : 'pre-wrap' }}>
    {rich ? parsed.value === value ? parsed.nodes : null : value}
  </div>;
}
