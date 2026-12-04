import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

/** Capture the hidden two-page report (see PrintableReport) into an A4 PDF. */
export async function exportReportPdf(patientName: string): Promise<void> {
  const reportElement = document.getElementById('printable-report');
  const page1 = document.getElementById('report-page-1');
  const page2 = document.getElementById('report-page-2');
  if (!reportElement || !page1 || !page2) return;

  try {
    // Temporarily show the report for capture
    reportElement.style.display = 'block';
    reportElement.style.position = 'fixed';
    reportElement.style.top = '0';
    reportElement.style.left = '0';
    reportElement.style.zIndex = '-9999';

    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const addCapture = async (element: HTMLElement) => {
      const canvas = await html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
      const ratio = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
      const width = canvas.width * ratio;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', (pageWidth - width) / 2, 0, width, canvas.height * ratio);
    };

    await addCapture(page1);
    pdf.addPage();
    await addCapture(page2);

    pdf.save(`Medical_Report_${patientName.replace(/\s+/g, '_')}_${Date.now()}.pdf`);
  } finally {
    reportElement.style.display = 'none';
  }
}
