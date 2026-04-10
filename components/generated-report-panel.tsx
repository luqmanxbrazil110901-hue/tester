"use client";

import { Copy, Download, FileText } from "lucide-react";

import {
  getReportLabels,
  type GeneratedReport,
} from "@/lib/reporting";
import type { LocaleCode } from "@/lib/types";
import { formatDateTime } from "@/lib/ui-format";

export function GeneratedReportPanel({
  copyState,
  locale,
  onCopy,
  onDownload,
  report,
}: Readonly<{
  copyState: "copied" | "idle";
  locale: LocaleCode;
  onCopy: () => void;
  onDownload: () => void;
  report: GeneratedReport;
}>) {
  const labels = getReportLabels(locale);

  return (
    <section className="panel report-panel fade-up">
      <div className="panel-heading">
        <div>
          <div className="panel-kicker">{labels.generatedReport}</div>
          <h2>{report.title}</h2>
          <div className="subtle-copy">
            {report.subtitle} • {labels.generatedAt}{" "}
            {formatDateTime(locale, report.generatedAt)}
          </div>
        </div>

        <div className="panel-heading-actions">
          <button
            className="secondary-button small-button"
            onClick={onCopy}
            type="button"
          >
            <Copy size={16} />
            {copyState === "copied" ? labels.copied : labels.copyReport}
          </button>
          <button
            className="secondary-button small-button"
            onClick={onDownload}
            type="button"
          >
            <Download size={16} />
            {labels.downloadReport}
          </button>
        </div>
      </div>

      <div className="report-sections">
        {report.sections.map((section) => (
          <div className="report-section" key={section.title}>
            <div className="report-section-title">
              <FileText size={16} />
              <span>{section.title}</span>
            </div>

            <div className="cycle-table-shell">
              <table className="cycle-table report-table">
                <thead>
                  <tr>
                    {section.columns.map((column) => (
                      <th key={column}>{column}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.rows.map((row, rowIndex) => (
                    <tr key={`${section.title}-${rowIndex}`}>
                      {row.map((cell, cellIndex) => (
                        <td
                          className={cellIndex === 0 ? "report-key-cell" : undefined}
                          key={`${section.title}-${rowIndex}-${cellIndex}`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
