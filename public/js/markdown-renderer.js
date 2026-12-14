(function () {
  const STYLE_ID = 'techupdates-md-styles';

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .tu-md-body {
        line-height: 1.75;
        color: #1e293b;
        font-size: 1rem;
      }
      .tu-md-body h1 {
        font-size: 1.85rem;
        font-weight: 800;
        margin: 1.5rem 0 0.9rem;
        color: #0f172a;
      }
      .tu-md-body h2 {
        font-size: 1.45rem;
        font-weight: 700;
        margin: 1.6rem 0 0.75rem;
        padding-bottom: 0.35rem;
        border-bottom: 1px solid #e2e8f0;
        color: #0f172a;
      }
      .tu-md-body h3 {
        font-size: 1.18rem;
        font-weight: 700;
        margin: 1.25rem 0 0.5rem;
        color: #1e293b;
      }
      .tu-md-body h4 {
        font-size: 1.05rem;
        font-weight: 700;
        margin: 1rem 0 0.4rem;
        color: #334155;
      }
      .tu-md-body p {
        margin: 0.75rem 0;
      }
      .tu-md-body ul, .tu-md-body ol {
        margin: 0.75rem 0 0.75rem 1.4rem;
      }
      .tu-md-body li {
        margin: 0.35rem 0;
      }
      .tu-md-body hr {
        border: 0;
        border-top: 1px solid #e2e8f0;
        margin: 1.5rem 0;
      }
      .tu-md-body img {
        max-width: 100%;
        height: auto;
        border-radius: 8px;
        margin: 1rem 0;
        border: 1px solid #e2e8f0;
      }
      .tu-md-body code {
        background: #f1f5f9;
        color: #0f172a;
        padding: 0.15rem 0.4rem;
        border-radius: 4px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.9em;
      }
      .tu-md-body pre {
        background: #0f172a;
        color: #f8fafc;
        padding: 1rem 1.15rem;
        border-radius: 8px;
        overflow-x: auto;
        margin: 1rem 0;
      }
      .tu-md-body pre code {
        background: transparent;
        color: inherit;
        padding: 0;
        font-size: 0.88rem;
      }
      .tu-table-wrap {
        width: 100%;
        overflow-x: auto;
        margin: 1.25rem 0;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
      }
      .tu-table {
        width: 100%;
        border-collapse: collapse;
        text-align: left;
        background: #ffffff;
        font-size: 0.95rem;
      }
      .tu-table thead {
        background: #0f172a;
        color: #ffffff;
      }
      .tu-table th {
        padding: 12px 16px;
        font-weight: 600;
        border-right: 1px solid #334155;
      }
      .tu-table th:last-child {
        border-right: none;
      }
      .tu-table td {
        padding: 11px 16px;
        border-bottom: 1px solid #e2e8f0;
        border-right: 1px solid #e2e8f0;
        vertical-align: top;
      }
      .tu-table td:last-child {
        border-right: none;
      }
      .tu-table tbody tr:nth-child(even) {
        background: #f8fafc;
      }
      .tu-table tbody tr:last-child td {
        border-bottom: none;
      }
    `;
    document.head.appendChild(style);
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function formatInline(text) {
    let s = escapeHtml(text);
    // Images: ![alt](url)
    s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" loading="lazy" />');
    // Inline code
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    // Bold
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // Italic
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    // Links
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return s;
  }

  function isTableRow(line) {
    const t = line.trim();
    return t.startsWith('|') && t.endsWith('|') && t.length > 2;
  }

  function isSeparatorRow(line) {
    const t = line.trim();
    return /^\|[\s:|-]+\|$/.test(t) && t.includes('-');
  }

  function splitCells(rowStr) {
    return rowStr
      .trim()
      .slice(1, -1)
      .split('|')
      .map((cell) => formatInline(cell.trim()));
  }

  function renderRichMarkdown(rawMd) {
    injectStyles();
    if (!rawMd) return '';

    const codeBlocks = [];
    // Extract fenced code blocks first so pipe characters inside code are never parsed as tables
    const withoutCode = String(rawMd).replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push(
        `<pre><code class="lang-${escapeHtml(lang || 'text')}">${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`
      );
      return `\n@@CODE_BLOCK_${idx}@@\n`;
    });

    const lines = withoutCode.split(/\r?\n/);
    const htmlParts = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Placeholder for code block
      const codeMatch = trimmed.match(/^@@CODE_BLOCK_(\d+)@@$/);
      if (codeMatch) {
        htmlParts.push(codeBlocks[Number(codeMatch[1])]);
        i++;
        continue;
      }

      // Full Markdown Table (header + separator + all consecutive pipe rows)
      if (isTableRow(trimmed) && i + 1 < lines.length && isSeparatorRow(lines[i + 1])) {
        const headers = splitCells(trimmed);
        i += 2;
        const rows = [];
        while (i < lines.length && isTableRow(lines[i])) {
          if (!isSeparatorRow(lines[i])) {
            rows.push(splitCells(lines[i]));
          }
          i++;
        }

        let tableHtml = '<div class="tu-table-wrap"><table class="tu-table"><thead><tr>';
        headers.forEach((h) => {
          tableHtml += `<th>${h}</th>`;
        });
        tableHtml += '</tr></thead><tbody>';
        rows.forEach((r) => {
          tableHtml += '<tr>';
          headers.forEach((_, colIdx) => {
            tableHtml += `<td>${r[colIdx] || ''}</td>`;
          });
          tableHtml += '</tr>';
        });
        tableHtml += '</tbody></table></div>';
        htmlParts.push(tableHtml);
        continue;
      }

      // Horizontal rule
      if (/^---+$/.test(trimmed)) {
        htmlParts.push('<hr />');
        i++;
        continue;
      }

      // Headings
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        htmlParts.push(`<h${level}>${formatInline(headingMatch[2])}</h${level}>`);
        i++;
        continue;
      }

      // Unordered list
      if (/^[-*]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
          items.push(`<li>${formatInline(lines[i].trim().replace(/^[-*]\s+/, ''))}</li>`);
          i++;
        }
        htmlParts.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(`<li>${formatInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
          i++;
        }
        htmlParts.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      // Standard paragraph
      htmlParts.push(`<p>${formatInline(trimmed)}</p>`);
      i++;
    }

    return `<div class="tu-md-body">${htmlParts.join('\n')}</div>`;
  }

  window.renderRichMarkdown = renderRichMarkdown;
})();
