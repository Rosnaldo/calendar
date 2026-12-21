// Fork do html2canvas que entende as cores do Tailwind (oklch, oklab, lab...).
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';

/**
 * Tira um printscreen (captura visual de tela) do componente de calendário
 * e o insere diretamente em um documento PDF para download.
 */
export async function generateCalendarPdf(
  elementId: string = 'printable-calendar',
  dateStr: string = 'calendar'
): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error(`Elemento com id "${elementId}" não foi encontrado.`);
  }

  // Largura com todas as equipes, inclusive as que só aparecem rolando a tela
  const fullWidth = Math.max(element.offsetWidth, element.querySelector('.overflow-x-auto')?.scrollWidth ?? 0);

  // Captura a imagem/screenshot do componente calendário
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    onclone: (clonedDoc) => {
      // Oculta botões de controle na captura do PDF
      const headerButtons = clonedDoc.getElementById('printable-calendar-header-buttons');
      if (headerButtons) {
        headerButtons.style.display = 'none';
      }

      // Garante que o contêiner expanda para mostrar todas as colunas no printscreen
      const scrollContainer = clonedDoc.querySelector('.overflow-x-auto');
      if (scrollContainer) {
        (scrollContainer as HTMLElement).style.overflow = 'visible';
        (scrollContainer as HTMLElement).style.overflowX = 'visible';
        (scrollContainer as HTMLElement).style.width = 'auto';
        (scrollContainer as HTMLElement).style.maxWidth = 'none';
      }

      const printableCalendar = clonedDoc.getElementById('printable-calendar');
      if (printableCalendar) {
        printableCalendar.style.width = `${fullWidth}px`;
        printableCalendar.style.maxWidth = 'none';
        printableCalendar.style.borderRadius = '0px';
        printableCalendar.style.boxShadow = 'none';
      }

      // Previne corte de nomes e horários nos cards de tarefas ao gerar o PDF
      const taskCards = clonedDoc.querySelectorAll('[id^="task-card-"]');
      taskCards.forEach((card) => {
        const el = card as HTMLElement;
        el.style.overflow = 'visible';
        el.style.boxSizing = 'border-box';
        
        const innerEls = el.querySelectorAll('*');
        innerEls.forEach((child) => {
          const childEl = child as HTMLElement;
          childEl.style.overflow = 'visible';
          childEl.style.webkitLineClamp = 'unset';
          if (childEl.tagName === 'H4') {
            childEl.style.lineHeight = '1.25';
            childEl.style.paddingTop = '1px';
            childEl.style.paddingBottom = '1px';
          } else if (childEl.tagName === 'SPAN') {
            childEl.style.lineHeight = '1.3';
          }
        });
      });
    },
  });

  const imgData = canvas.toDataURL('image/jpeg', 0.95);

  // Cria o PDF no formato paisagem (landscape) A4 e dimensiona a imagem capturada
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = pdf.internal.pageSize.getHeight();

  const margin = 10;
  const printableWidth = pdfWidth - margin * 2;
  const printableHeight = pdfHeight - margin * 2;

  const canvasWidth = canvas.width;
  const canvasHeight = canvas.height;
  const ratio = canvasWidth / canvasHeight;

  let imgWidth = printableWidth;
  let imgHeight = imgWidth / ratio;

  if (imgHeight > printableHeight) {
    imgHeight = printableHeight;
    imgWidth = imgHeight * ratio;
  }

  const xOffset = margin + (printableWidth - imgWidth) / 2;
  const yOffset = margin + (printableHeight - imgHeight) / 2;

  pdf.addImage(imgData, 'JPEG', xOffset, yOffset, imgWidth, imgHeight);

  const formattedDateStr = dateStr ? dateStr.split('T')[0] : 'calendar';
  pdf.save(`cronograma_${formattedDateStr}.pdf`);
}
