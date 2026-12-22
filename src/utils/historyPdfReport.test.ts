import { describe, expect, it } from 'vitest';
import {
  HISTORY_REPORT_DISCLAIMER,
  PENDING_DOSE_EXPLANATION,
  UNRECORDED_DOSE_EXPLANATION,
  buildHistoryPdfReportHtml,
  escapeHtml,
  historyReportTitle,
} from './historyPdfReport';

const sample = {
  generatedAtLabel: '22 Dec 2026, 12:30',
  periodLabel: '16 Dec 2026 to 22 Dec 2026',
  medicationFilterLabel: 'All medications',
  eventFilterLabel: 'All events',
  iconUrl: '/icon-192.png',
  events: [
    {
      doseDayLabel: '22 December 2026 · Morning',
      medicationName: 'Morning tablet',
      sessionLabel: 'Morning',
      statusLabel: 'Taken',
      recordedAtLabel: '22 Dec 2026, 8:05 am',
      notTakenReason: '',
      notes: '',
      unrecorded: false,
    },
    {
      doseDayLabel: '22 December 2026 · Evening',
      medicationName: 'Evening tablet',
      sessionLabel: 'Evening',
      statusLabel: 'Pending',
      recordedAtLabel: 'No recording time',
      notTakenReason: '',
      notes: '',
      unrecorded: false,
      pending: true,
    },
    {
      doseDayLabel: '21 December 2026 · Evening',
      medicationName: 'Evening tablet',
      sessionLabel: 'Evening',
      statusLabel: 'Not taken',
      recordedAtLabel: '21 Dec 2026, 9:10 pm',
      notTakenReason: 'Felt unwell',
      notes: '',
      unrecorded: false,
    },
    {
      doseDayLabel: '20 December 2026 · Night',
      medicationName: 'Night tablet',
      sessionLabel: 'Night',
      statusLabel: 'Not recorded',
      recordedAtLabel: 'No recording time',
      notTakenReason: '',
      notes: 'No taken or not-taken entry was saved',
      unrecorded: true,
    },
    {
      doseDayLabel: '20 December 2026',
      medicationName: 'General note',
      sessionLabel: '',
      statusLabel: 'Note',
      recordedAtLabel: '20 Dec 2026, 3:15 pm',
      notTakenReason: '',
      notes: 'Slept poorly',
      unrecorded: false,
    },
  ],
  targetProgress: [
    {
      doseDayLabel: 'Tue, 22 Dec 2026',
      medicationName: 'Rescue inhaler',
      statusLabel: 'Below target',
      detail: '1 of 2 doses logged',
    },
  ],
};

describe('history PDF report', () => {
  it('escapes user-entered text', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
  });

  it('includes branding, period, filters, generation date and the medical-advice statement', () => {
    const html = buildHistoryPdfReportHtml(sample);
    expect(html).toContain('My Meds Record');
    expect(html).toContain('/icon-192.png');
    expect(html).toContain('16 Dec 2026 to 22 Dec 2026');
    expect(html).toContain('All medications');
    expect(html).toContain('All events');
    expect(html).toContain('22 Dec 2026, 12:30');
    expect(html).toContain(HISTORY_REPORT_DISCLAIMER);
    expect(html).toContain('does not constitute medical advice');
    expect(historyReportTitle(sample.periodLabel)).toContain('My Meds Record');
  });

  it('includes medication, session, status, recording time, not-taken reason and notes', () => {
    const html = buildHistoryPdfReportHtml(sample);
    expect(html).toContain('Morning tablet');
    expect(html).toContain('Morning');
    expect(html).toContain('Taken');
    expect(html).toContain('22 December 2026 · Morning');
    expect(html).toContain('22 Dec 2026, 8:05 am');
    expect(html).toContain('Felt unwell');
    expect(html).toContain('Slept poorly');
    expect(html).toContain('Recorded at');
    expect(html).toContain('<th>Date</th>');
    expect(html).not.toContain('<th>Scheduled</th>');
    expect(html).toContain('<table>');
    expect(html).not.toContain('print-events');
    expect(html).not.toContain('event-card');
    expect(html).toContain('1 of 2 doses logged');
  });

  it('prints the same table shown on screen', () => {
    const html = buildHistoryPdfReportHtml(sample);
    expect(html).toContain('@media print');
    expect(html).toContain('table { display: table; }');
    expect(html).not.toContain('.print-events { display: block; }');
    expect(html).not.toContain('.screen-table { display: none; }');
  });

  it('does not present unrecorded doses as confirmed missed medication', () => {
    const html = buildHistoryPdfReportHtml(sample);
    expect(html).toContain('Not recorded');
    expect(html).toContain('Pending');
    expect(html).toContain('No recording time');
    expect(html).toContain(UNRECORDED_DOSE_EXPLANATION);
    expect(html).toContain(PENDING_DOSE_EXPLANATION);
    expect(html).not.toMatch(/>\s*Missed\s*</i);
    expect(html).not.toContain('2026-12-20T12:00:00');
    expect(html).not.toContain('12:00 pm');
  });

  it('keeps the report on the device and does not load an external report service', () => {
    const html = buildHistoryPdfReportHtml(sample);
    expect(html).toContain('prepared on this device');
    expect(html).not.toMatch(/https?:\/\//i);
    expect(html).not.toContain('fonts.googleapis.com');
  });
});
