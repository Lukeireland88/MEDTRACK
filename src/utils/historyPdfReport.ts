export const HISTORY_REPORT_DISCLAIMER =
  'This report is based on records you entered in My Meds Record. It does not constitute medical advice.';

export const UNRECORDED_DOSE_EXPLANATION =
  'Not recorded means no taken or not-taken entry was saved for that dose. It does not confirm that a dose was missed.';

export type HistoryPdfEventRow = {
  doseDayLabel: string;
  medicationName: string;
  sessionLabel: string;
  statusLabel: string;
  recordedAtLabel: string;
  notTakenReason: string;
  notes: string;
  unrecorded: boolean;
};

export type HistoryPdfTargetRow = {
  doseDayLabel: string;
  medicationName: string;
  statusLabel: string;
  detail: string;
};

export type HistoryPdfReportInput = {
  generatedAtLabel: string;
  periodLabel: string;
  medicationFilterLabel: string;
  eventFilterLabel: string;
  iconUrl: string;
  events: HistoryPdfEventRow[];
  targetProgress: HistoryPdfTargetRow[];
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function historyReportTitle(periodLabel: string): string {
  return `My Meds Record history ${periodLabel}`;
}

function dashIfEmpty(value: string): string {
  const trimmed = value.trim();
  return trimmed ? trimmed : '—';
}

function eventRowsHtml(events: HistoryPdfEventRow[]): string {
  if (events.length === 0) {
    return '<p class="empty">No matching dose events or observations in this report.</p>';
  }

  const rows = events
    .map((row) => {
      const statusClass = row.unrecorded ? 'status unrecorded' : 'status';
      return `<tr>
        <td>${escapeHtml(row.doseDayLabel)}</td>
        <td>${escapeHtml(row.medicationName)}</td>
        <td>${escapeHtml(dashIfEmpty(row.sessionLabel))}</td>
        <td class="${statusClass}">${escapeHtml(row.statusLabel)}</td>
        <td>${escapeHtml(row.recordedAtLabel)}</td>
        <td>${escapeHtml(dashIfEmpty(row.notTakenReason))}</td>
        <td>${escapeHtml(dashIfEmpty(row.notes))}</td>
      </tr>`;
    })
    .join('');

  const cards = events
    .map((row) => {
      const statusClass = row.unrecorded ? 'status unrecorded' : 'status';
      return `<article class="event-card">
        <p class="event-day">${escapeHtml(row.doseDayLabel)}</p>
        <p class="event-title"><strong>${escapeHtml(row.medicationName)}</strong> · <span class="${statusClass}">${escapeHtml(row.statusLabel)}</span></p>
        <p>Session: ${escapeHtml(dashIfEmpty(row.sessionLabel))}</p>
        <p>Recorded at: ${escapeHtml(row.recordedAtLabel)}</p>
        <p>Not-taken reason: ${escapeHtml(dashIfEmpty(row.notTakenReason))}</p>
        <p>Notes: ${escapeHtml(dashIfEmpty(row.notes))}</p>
      </article>`;
    })
    .join('');

  return `<table class="screen-table">
    <thead>
      <tr>
        <th>Dose day</th>
        <th>Medication</th>
        <th>Session</th>
        <th>Status</th>
        <th>Recorded at</th>
        <th>Not-taken reason</th>
        <th>Notes</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="print-events">${cards}</div>`;
}

function targetRowsHtml(rows: HistoryPdfTargetRow[]): string {
  if (rows.length === 0) return '';

  const body = rows
    .map(
      (row) => `<tr>
        <td>${escapeHtml(row.doseDayLabel)}</td>
        <td>${escapeHtml(row.medicationName)}</td>
        <td>${escapeHtml(row.statusLabel)}</td>
        <td>${escapeHtml(row.detail)}</td>
      </tr>`
    )
    .join('');

  return `<section>
    <h2>Daily target progress</h2>
    <p class="muted">These rows show flexible medication targets. They are not individual dose records.</p>
    <table>
      <thead>
        <tr>
          <th>Dose day</th>
          <th>Medication</th>
          <th>Status</th>
          <th>Progress</th>
        </tr>
      </thead>
      <tbody>${body}</tbody>
    </table>
  </section>`;
}

export function buildHistoryPdfReportHtml(input: HistoryPdfReportInput): string {
  const title = historyReportTitle(input.periodLabel);
  const hasUnrecorded = input.events.some((row) => row.unrecorded);

  return `<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex,nofollow" />
    <title>${escapeHtml(title)}</title>
    <style>
      :root { color-scheme: light; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        color: #0f172a;
        background: #fff;
        font: 14px/1.45 "Segoe UI", system-ui, sans-serif;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: center;
        justify-content: space-between;
        padding: 12px 16px;
        border-bottom: 1px solid #dbe4f0;
        background: #f8fbff;
      }
      .toolbar p { margin: 0; color: #334155; max-width: 42rem; }
      .toolbar button {
        border: 0;
        border-radius: 10px;
        background: #2563eb;
        color: #fff;
        font: inherit;
        font-weight: 700;
        padding: 10px 14px;
        cursor: pointer;
      }
      main { padding: 20px 16px 32px; }
      header.brand {
        display: flex;
        gap: 12px;
        align-items: center;
        margin-bottom: 16px;
      }
      header.brand img {
        width: 48px;
        height: 48px;
        border-radius: 12px;
      }
      .kicker {
        margin: 0;
        color: #1d4ed8;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      h1 { margin: 2px 0 0; font-size: 24px; line-height: 1.2; }
      h2 { margin: 24px 0 8px; font-size: 16px; }
      .meta { display: grid; gap: 6px; margin: 0 0 16px; }
      .meta div { display: grid; grid-template-columns: 10.5rem 1fr; gap: 8px; }
      .meta dt { margin: 0; color: #475569; font-weight: 700; }
      .meta dd { margin: 0; }
      .notice, .disclaimer {
        margin: 0 0 12px;
        padding: 10px 12px;
        border-radius: 10px;
      }
      .notice { background: #f1f5f9; color: #334155; }
      .disclaimer { background: #eff6ff; color: #1e3a8a; }
      .muted, .empty { color: #475569; }
      table { width: 100%; border-collapse: collapse; margin-top: 8px; }
      th, td {
        border: 1px solid #cbd5e1;
        padding: 7px 8px;
        text-align: left;
        vertical-align: top;
        overflow-wrap: break-word;
      }
      th { background: #f8fafc; font-size: 12px; }
      td.status, .status { font-weight: 700; }
      td.unrecorded, .unrecorded { color: #334155; }
      .print-events { display: none; }
      .event-card {
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        padding: 10px 12px;
        margin: 0 0 10px;
      }
      .event-card p { margin: 0 0 4px; }
      .event-day { color: #475569; font-size: 12px; font-weight: 700; }
      .event-title { font-size: 15px; }
      footer { margin-top: 20px; color: #334155; font-size: 12px; }
      @media print {
        .toolbar, .screen-table { display: none; }
        .print-events { display: block; }
        main { padding: 0; }
        thead { display: table-header-group; }
        tr, .notice, .disclaimer, .event-card { break-inside: avoid; }
        a { color: inherit; text-decoration: none; }
      }
      @page { size: A4; margin: 14mm; }
    </style>
  </head>
  <body>
    <div class="toolbar">
      <p>This report was prepared on this device. Use Print or save as PDF. No health records are sent to an external report service.</p>
      <button type="button" onclick="window.print()">Print or save as PDF</button>
    </div>
    <main>
      <header class="brand">
        <img src="${escapeHtml(input.iconUrl)}" alt="" />
        <div>
          <p class="kicker">My Meds Record</p>
          <h1>Medication history report</h1>
        </div>
      </header>
      <dl class="meta">
        <div><dt>Reporting period</dt><dd>${escapeHtml(input.periodLabel)}</dd></div>
        <div><dt>Medications</dt><dd>${escapeHtml(input.medicationFilterLabel)}</dd></div>
        <div><dt>Event filter</dt><dd>${escapeHtml(input.eventFilterLabel)}</dd></div>
        <div><dt>Generated</dt><dd>${escapeHtml(input.generatedAtLabel)}</dd></div>
      </dl>
      <p class="disclaimer">${escapeHtml(HISTORY_REPORT_DISCLAIMER)}</p>
      ${hasUnrecorded ? `<p class="notice">${escapeHtml(UNRECORDED_DOSE_EXPLANATION)}</p>` : ''}
      <section>
        <h2>Recorded history</h2>
        ${eventRowsHtml(input.events)}
      </section>
      ${targetRowsHtml(input.targetProgress)}
      <footer>
        <p>${escapeHtml(HISTORY_REPORT_DISCLAIMER)}</p>
        <p>Always follow the instructions from your doctor, pharmacist or medication packaging.</p>
      </footer>
    </main>
    <script>
      window.addEventListener('load', function () {
        window.setTimeout(function () { window.print(); }, 250);
      });
    </script>
  </body>
</html>`;
}

function printReportInFrame(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDocument = iframe.contentDocument;
  if (!frameWindow || !frameDocument) {
    iframe.remove();
    throw new Error('Could not prepare the printable report.');
  }

  frameDocument.open();
  frameDocument.write(html);
  frameDocument.close();

  const cleanup = () => {
    iframe.remove();
  };
  frameWindow.addEventListener('afterprint', cleanup);
  window.setTimeout(() => {
    frameWindow.focus();
    frameWindow.print();
  }, 250);
  window.setTimeout(cleanup, 120_000);
}

/** Opens a printable report in a new tab, or prints it from this page if pop-ups are blocked. */
export function openPrintableHistoryReport(html: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const reportWindow = window.open(url, '_blank');
  if (reportWindow) {
    reportWindow.opener = null;
    window.setTimeout(() => URL.revokeObjectURL(url), 120_000);
    return;
  }
  URL.revokeObjectURL(url);
  printReportInFrame(html);
}
