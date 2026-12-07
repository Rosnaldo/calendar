import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

/**
 * Conversão de cores OKLCH / OKLAB / color(srgb ...) em RGB para compatibilidade com html2canvas
 */

function oklchToRgb(lStr: string, cStr: string, hStr: string, aStr?: string): string {
  let L = lStr.endsWith('%') ? parseFloat(lStr) / 100 : parseFloat(lStr);
  const C = parseFloat(cStr);
  const H = parseFloat(hStr);

  let A = 1;
  if (aStr) {
    A = aStr.endsWith('%') ? parseFloat(aStr) / 100 : parseFloat(aStr);
  }

  const hRad = (H * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const b = C * Math.sin(hRad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b_ = -0.0041960863 * l - 0.7034186145 * m + 1.7076147010 * s;

  const toSRGB = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  };

  const R = Math.round(toSRGB(r) * 255);
  const G = Math.round(toSRGB(g) * 255);
  const B = Math.round(toSRGB(b_) * 255);

  if (isNaN(R) || isNaN(G) || isNaN(B)) {
    return 'rgb(100, 116, 139)';
  }

  if (A === 1) {
    return `rgb(${R}, ${G}, ${B})`;
  } else {
    return `rgba(${R}, ${G}, ${B}, ${A})`;
  }
}

function oklabToRgb(lStr: string, aStr: string, bStr: string, alphaStr?: string): string {
  let L = lStr.endsWith('%') ? parseFloat(lStr) / 100 : parseFloat(lStr);
  const a = aStr.endsWith('%') ? parseFloat(aStr) / 100 : parseFloat(aStr);
  const b = bStr.endsWith('%') ? parseFloat(bStr) / 100 : parseFloat(bStr);

  let A = 1;
  if (alphaStr) {
    A = alphaStr.endsWith('%') ? parseFloat(alphaStr) / 100 : parseFloat(alphaStr);
  }

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b_ = -0.0041960863 * l - 0.7034186145 * m + 1.7076147010 * s;

  const toSRGB = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  };

  const R = Math.round(toSRGB(r) * 255);
  const G = Math.round(toSRGB(g) * 255);
  const B = Math.round(toSRGB(b_) * 255);

  if (isNaN(R) || isNaN(G) || isNaN(B)) {
    return 'rgb(100, 116, 139)';
  }

  if (A === 1) {
    return `rgb(${R}, ${G}, ${B})`;
  } else {
    return `rgba(${R}, ${G}, ${B}, ${A})`;
  }
}

function colorSrgbToRgb(match: string): string {
  try {
    const inner = match.substring(match.indexOf('(') + 1, match.length - 1).trim();
    const slashParts = inner.split('/');
    const colorPart = slashParts[0].trim();
    const alphaPart = slashParts[1] ? slashParts[1].trim() : undefined;

    const parts = colorPart.split(/[\s,]+/).filter(Boolean);
    if (parts.length < 4) {
      return 'rgb(100, 116, 139)';
    }

    const rVal = parts[1].endsWith('%') ? parseFloat(parts[1]) / 100 : parseFloat(parts[1]);
    const gVal = parts[2].endsWith('%') ? parseFloat(parts[2]) / 100 : parseFloat(parts[2]);
    const bVal = parts[3].endsWith('%') ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);

    const R = Math.round(Math.max(0, Math.min(1, isNaN(rVal) ? 0 : rVal)) * 255);
    const G = Math.round(Math.max(0, Math.min(1, isNaN(gVal) ? 0 : gVal)) * 255);
    const B = Math.round(Math.max(0, Math.min(1, isNaN(bVal) ? 0 : bVal)) * 255);

    let A = 1;
    if (alphaPart) {
      A = alphaPart.endsWith('%') ? parseFloat(alphaPart) / 100 : parseFloat(alphaPart);
      if (isNaN(A)) A = 1;
    }

    return A >= 1 ? `rgb(${R}, ${G}, ${B})` : `rgba(${R}, ${G}, ${B}, ${A})`;
  } catch (e) {
    return 'rgb(100, 116, 139)';
  }
}

function cleanColorString(match: string, type: 'oklch' | 'oklab'): string {
  try {
    const inner = match.substring(type.length + 1, match.length - 1).trim();

    const slashParts = inner.split('/');
    const colorPart = slashParts[0].trim();
    const alphaPart = slashParts[1] ? slashParts[1].trim() : undefined;

    if (colorPart.includes('var(')) {
      return 'rgb(100, 116, 139)';
    }

    const parts = colorPart.split(/[\s,]+/).filter(Boolean);
    if (parts.length < 3) {
      return 'rgb(100, 116, 139)';
    }

    const p1 = parts[0];
    const p2 = parts[1];
    const p3 = parts[2];

    let resolvedAlpha = alphaPart;
    if (alphaPart && alphaPart.includes('var(')) {
      resolvedAlpha = '1';
    }

    if (type === 'oklch') {
      return oklchToRgb(p1, p2, p3, resolvedAlpha);
    } else {
      return oklabToRgb(p1, p2, p3, resolvedAlpha);
    }
  } catch (e) {
    return 'rgb(100, 116, 139)';
  }
}

function replaceUnsupportedColorsInCss(cssText: string): string {
  if (!cssText) return '';

  if (
    !cssText.includes('oklch') &&
    !cssText.includes('oklab') &&
    !cssText.includes('OKLCH') &&
    !cssText.includes('OKLAB') &&
    !cssText.includes('color(')
  ) {
    return cssText;
  }

  let result = cssText;

  const oklchRegex = /oklch\(((?:[^()]+|\([^()]*\))*)\)/gi;
  result = result.replace(oklchRegex, (match) => {
    return cleanColorString(match, 'oklch');
  });

  const oklabRegex = /oklab\(((?:[^()]+|\([^()]*\))*)\)/gi;
  result = result.replace(oklabRegex, (match) => {
    return cleanColorString(match, 'oklab');
  });

  const colorFuncRegex = /color\(((?:[^()]+|\([^()]*\))*)\)/gi;
  result = result.replace(colorFuncRegex, (match) => {
    return colorSrgbToRgb(match);
  });

  result = result.replace(/oklch\([^)]+\)/gi, 'rgb(100, 116, 139)');
  result = result.replace(/oklab\([^)]+\)/gi, 'rgb(100, 116, 139)');
  result = result.replace(/color\([^)]+\)/gi, 'rgb(100, 116, 139)');

  return result;
}

function cleanUnsupportedColorsInClonedDocument(clonedDoc: Document): void {
  let cssText = '';

  try {
    const sheets = document.styleSheets;
    for (let i = 0; i < sheets.length; i++) {
      const sheet = sheets[i];
      try {
        const rules = sheet.cssRules || sheet.rules;
        if (rules) {
          for (let j = 0; j < rules.length; j++) {
            cssText += rules[j].cssText + '\n';
          }
        }
      } catch (e) {
        // Ignore cross-origin stylesheet reading errors
      }
    }
  } catch (err) {
    console.error('Error reading document stylesheets:', err);
  }

  const styles = clonedDoc.getElementsByTagName('style');
  for (let i = 0; i < styles.length; i++) {
    const style = styles[i];
    if (style.innerHTML) {
      cssText += style.innerHTML + '\n';
    }
  }

  const cleanedCssText = replaceUnsupportedColorsInCss(cssText);

  const links = Array.from(clonedDoc.getElementsByTagName('link'));
  for (const link of links) {
    if (link.getAttribute('rel') === 'stylesheet') {
      link.parentNode?.removeChild(link);
    }
  }

  const existingStyles = Array.from(clonedDoc.getElementsByTagName('style'));
  for (const style of existingStyles) {
    style.parentNode?.removeChild(style);
  }

  const cleanStyleTag = clonedDoc.createElement('style');
  cleanStyleTag.innerHTML = cleanedCssText;
  clonedDoc.head.appendChild(cleanStyleTag);

  const allElements = clonedDoc.getElementsByTagName('*');
  for (let i = 0; i < allElements.length; i++) {
    const el = allElements[i] as HTMLElement;
    const styleAttr = el.getAttribute('style');
    if (
      styleAttr &&
      (styleAttr.includes('oklch') ||
        styleAttr.includes('oklab') ||
        styleAttr.includes('OKLCH') ||
        styleAttr.includes('OKLAB') ||
        styleAttr.includes('color('))
    ) {
      el.setAttribute('style', replaceUnsupportedColorsInCss(styleAttr));
    }
  }
}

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

  // Captura a imagem/screenshot do componente calendário sanitizando cores oklch
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    onclone: (clonedDoc) => {
      // Sanitiza folhas de estilo e regras CSS que contenham oklch/oklab
      cleanUnsupportedColorsInClonedDocument(clonedDoc);

      const targetWin = clonedDoc.defaultView || window;

      const patchWin = (win: Window) => {
        if ((win as any).__isGetComputedStylePatched) return;
        const orig = win.getComputedStyle.bind(win);

        win.getComputedStyle = (elt: Element, pseudoElt?: string | null) => {
          const style = orig(elt, pseudoElt);
          return new Proxy(style, {
            get(target, prop, _receiver) {
              if (prop === 'getPropertyValue') {
                return (propertyName: string) => {
                  const val = target.getPropertyValue(propertyName);
                  if (
                    typeof val === 'string' &&
                    (val.includes('oklch') ||
                      val.includes('oklab') ||
                      val.includes('OKLCH') ||
                      val.includes('OKLAB') ||
                      val.includes('color('))
                  ) {
                    return replaceUnsupportedColorsInCss(val);
                  }
                  return val;
                };
              }
              const val = Reflect.get(target, prop, target);
              if (
                typeof val === 'string' &&
                (val.includes('oklch') ||
                  val.includes('oklab') ||
                  val.includes('OKLCH') ||
                  val.includes('OKLAB') ||
                  val.includes('color('))
              ) {
                return replaceUnsupportedColorsInCss(val);
              }
              if (typeof val === 'function') {
                return val.bind(target);
              }
              return val;
            },
          });
        };
        (win as any).__isGetComputedStylePatched = true;
      };

      if (targetWin) patchWin(targetWin);
      if (window) patchWin(window);

      const colorProps = [
        'color',
        'background-color',
        'border-color',
        'border-top-color',
        'border-right-color',
        'border-bottom-color',
        'border-left-color',
        'outline-color',
        'fill',
        'stroke',
        'box-shadow',
      ];
      const allEls = clonedDoc.getElementsByTagName('*');
      for (let i = 0; i < allEls.length; i++) {
        const el = allEls[i] as HTMLElement;
        try {
          const comp = targetWin.getComputedStyle(el);
          for (const prop of colorProps) {
            const val = comp.getPropertyValue(prop);
            if (
              val &&
              (val.includes('oklch') ||
                val.includes('oklab') ||
                val.includes('OKLCH') ||
                val.includes('OKLAB') ||
                val.includes('color('))
            ) {
              const cleaned = replaceUnsupportedColorsInCss(val);
              el.style.setProperty(prop, cleaned);
            }
          }
        } catch (e) {
          // Ignora erros de propriedades de elementos não-HTML
        }
      }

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
        printableCalendar.style.width = 'auto';
        printableCalendar.style.maxWidth = 'none';
        printableCalendar.style.borderRadius = '0px';
        printableCalendar.style.boxShadow = 'none';
      }

      // Previne corte de nomes e horários nos cards de tarefas ao gerar PDF no html2canvas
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
