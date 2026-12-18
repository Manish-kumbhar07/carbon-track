import { jsPDF } from 'jspdf';
import { formatDisplayDate } from './emissions.js';

export function downloadTraceableReportPdf(report, shipments, fileName) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  let y = 56;

  doc.setFillColor(20, 83, 45);
  doc.rect(margin, y - 16, 22, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('CT', margin + 3.5, y - 1);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(18);
  doc.text('CarbonTrack', margin + 30, y);

  doc.setFont('courier', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text('GLEC_v3 · ISO 14083', 547, y, { align: 'right' });

  y += 28;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, 547, y);

  y += 28;
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 83, 45);
  doc.text('TRACEABLE SCOPE 3 LOGISTICS EMISSIONS REPORT', margin, y);

  const orgName = String(report.organization || 'Organization');
  const industry = String(report.industry || 'Logistics');
  const periodStart = report.periodStart ? formatDisplayDate(report.periodStart) : '—';
  const periodEnd = report.periodEnd ? formatDisplayDate(report.periodEnd) : '—';
  const totalCo2eKg = Number(report.totalCo2eKg || 0);
  const shipmentCount = Number(report.shipmentCount ?? shipments.length ?? 0);
  const aiPct = Number(report.aiPct ?? 0);
  const manualPct = Number(report.manualPct ?? 100 - aiPct);
  const factorVersion = String(report.factorVersion || 'GLEC_v3');
  const generatedLabel = report.uploadDate
    ? formatDisplayDate(String(report.uploadDate).slice(0, 10))
    : formatDisplayDate(new Date().toISOString().slice(0, 10));

  y += 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text(orgName, margin, y);

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Industry: ${industry}   |   Reporting Period: ${periodStart} - ${periodEnd}`,
    margin,
    y
  );

  y += 28;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, 499, 72, 4, 4, 'FD');

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('TOTAL CO2e', margin + 16, y + 22);
  doc.text('UNCERTAINTY BAND', margin + 160, y + 22);
  doc.text('SHIPMENTS', margin + 295, y + 22);
  doc.text('DATA PROVENANCE', margin + 385, y + 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `${totalCo2eKg.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`,
    margin + 16,
    y + 48
  );
  doc.text('+/- 12%', margin + 160, y + 48);
  doc.text(`${shipmentCount}`, margin + 295, y + 48);
  doc.text(`${aiPct}% AI / ${manualPct}% Manual`, margin + 385, y + 48);

  y += 98;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Included Shipments Ledger', margin, y);

  y += 14;
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, 499, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Date', margin + 8, y + 15);
  doc.text('Supplier', margin + 78, y + 15);
  doc.text('Weight', margin + 208, y + 15);
  doc.text('Distance', margin + 260, y + 15);
  doc.text('Mode', margin + 320, y + 15);
  doc.text('CO2e', margin + 408, y + 15);
  doc.text('Source', margin + 455, y + 15);

  y += 24;
  const rows = shipments.slice(0, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);

  rows.forEach((s) => {
    if (y > 700) return;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 22, 547, y + 22);
    doc.setTextColor(71, 85, 105);
    doc.text(formatDisplayDate(s.date), margin + 8, y + 15);
    doc.setTextColor(15, 23, 42);
    doc.text(String(s.supplier || '').slice(0, 22), margin + 78, y + 15);
    doc.text(`${Number(s.weightTons || 0).toFixed(1)} t`, margin + 208, y + 15);
    doc.text(`${Number(s.distanceKm || 0)} km`, margin + 260, y + 15);
    doc.text(String(s.vehicleType || ''), margin + 320, y + 15);
    doc.text(`${Number(s.co2eKg || 0).toFixed(1)} kg`, margin + 408, y + 15);
    doc.text(s.dataSource === 'AI-Extracted' ? 'AI' : 'Manual', margin + 455, y + 15);
    y += 22;
  });

  y = Math.max(y + 28, 720);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, 499, 64, 4, 4, 'FD');

  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(20, 83, 45);
  doc.text('CRYPTOGRAPHIC SHA-256 INTEGRITY SEAL', margin + 12, y + 18);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`sha256:${report.hash || 'pending'}`, margin + 12, y + 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `This is a traceable emissions report, not a certified audit. Factor version: ${factorVersion} | Generated: ${generatedLabel}`,
    margin + 12,
    y + 50
  );

  doc.save(fileName || `CarbonTrack_Report_${report.shortHash || 'export'}.pdf`);
}
