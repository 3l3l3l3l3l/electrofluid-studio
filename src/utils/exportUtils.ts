import { ProjectMetadata, SchematicComponent, SchematicProject } from '../types';
import { getComponentDefinition } from '../catalog/componentCatalog';

export interface BomRow {
  category: string;
  type: string;
  name: string;
  standard: string;
  labels: string[];
  quantity: number;
}

export function generateBomRows(components: SchematicComponent[]): BomRow[] {
  const map = new Map<string, BomRow>();
  for (const c of components) {
    const def = getComponentDefinition(c.type);
    const key = c.type;
    const catLabel =
      def.category === 'pneumatic'
        ? 'Pneumatyka'
        : def.category === 'dc_control'
          ? 'Sterowanie 24V'
          : def.category === 'ac_power'
            ? 'Siła 400V AC'
            : 'PLC';
    let row = map.get(key);
    if (!row) {
      row = {
        category: catLabel,
        type: def.shortName,
        name: def.name,
        standard: def.standard,
        labels: [],
        quantity: 0,
      };
      map.set(key, row);
    }
    row.quantity += 1;
    if (c.label) row.labels.push(c.label);
  }
  return Array.from(map.values()).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

export function exportBomCsv(rows: BomRow[], projectName: string): void {
  const header = ['Lp.', 'Kategoria', 'Oznaczenia', 'Nazwa aparatu', 'Norma', 'Ilość'];
  const lines = [header.join(';')];
  rows.forEach((r, idx) => {
    lines.push(
      [
        idx + 1,
        r.category,
        `"${r.labels.join(', ')}"`,
        `"${r.name}"`,
        r.standard,
        r.quantity,
      ].join(';')
    );
  });
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${slugify(projectName)}_BOM.csv`);
}

export function exportProjectJson(project: SchematicProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `${slugify(project.metadata.name)}.json`);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Wraps the schematic SVG DOM content inside an ISO engineering drawing sheet with border and title block.
 */
export function buildFramedSvgString(
  schematicSvg: SVGSVGElement,
  metadata: ProjectMetadata,
  contentBounds: { minX: number; minY: number; maxX: number; maxY: number }
): string {
  const pad = 60;
  const cw = Math.max(600, contentBounds.maxX - contentBounds.minX + pad * 2);
  const ch = Math.max(400, contentBounds.maxY - contentBounds.minY + pad * 2);

  const margin = 28;
  const titleBlockH = 72;
  const totalW = cw + margin * 2;
  const totalH = ch + margin * 2 + titleBlockH;

  // Clone content group from live SVG
  const contentGroup = schematicSvg.querySelector('[data-export-root="true"]');
  const innerSvg = contentGroup ? contentGroup.innerHTML : schematicSvg.innerHTML;

  const translateX = margin + pad - contentBounds.minX;
  const translateY = margin + pad - contentBounds.minY;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" style="background:#FFFFFF;font-family:Inter,Segoe UI,Arial,sans-serif;">
  <rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#FFFFFF"/>
  <!-- Outer frame -->
  <rect x="${margin}" y="${margin}" width="${cw}" height="${ch + titleBlockH}" fill="#FFFFFF" stroke="#0F172A" stroke-width="2"/>
  <rect x="${margin + 4}" y="${margin + 4}" width="${cw - 8}" height="${ch + titleBlockH - 8}" fill="none" stroke="#334155" stroke-width="0.8"/>
  <!-- Schematic content -->
  <g transform="translate(${translateX}, ${translateY})">
    ${innerSvg}
  </g>
  <!-- Title block -->
  <g transform="translate(${margin}, ${margin + ch})">
    <rect x="0" y="0" width="${cw}" height="${titleBlockH}" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.5"/>
    <line x1="${cw * 0.55}" y1="0" x2="${cw * 0.55}" y2="${titleBlockH}" stroke="#0F172A" stroke-width="1"/>
    <line x1="${cw * 0.78}" y1="0" x2="${cw * 0.78}" y2="${titleBlockH}" stroke="#0F172A" stroke-width="1"/>
    <line x1="0" y1="36" x2="${cw}" y2="36" stroke="#CBD5E1" stroke-width="1"/>
    <text x="14" y="16" font-size="9" fill="#64748B" font-weight="600">NAZWA PROJEKTU / SCHEMATU</text>
    <text x="14" y="31" font-size="14" fill="#0F172A" font-weight="700">${escapeXml(metadata.name)}</text>
    <text x="14" y="51" font-size="9" fill="#64748B" font-weight="600">OPIS / NORMA</text>
    <text x="14" y="64" font-size="11" fill="#334155">${escapeXml(metadata.description || 'ISO 1219 / IEC 60617 / IEC 61131-3')}</text>
    <text x="${cw * 0.55 + 12}" y="16" font-size="9" fill="#64748B" font-weight="600">AUTOR</text>
    <text x="${cw * 0.55 + 12}" y="30" font-size="12" fill="#0F172A" font-weight="600">${escapeXml(metadata.author || 'Inżynier Automatyk')}</text>
    <text x="${cw * 0.55 + 12}" y="51" font-size="9" fill="#64748B" font-weight="600">DATA</text>
    <text x="${cw * 0.55 + 12}" y="64" font-size="11" fill="#0F172A">${escapeXml(metadata.date)}</text>
    <text x="${cw * 0.78 + 12}" y="16" font-size="9" fill="#64748B" font-weight="600">SYSTEM CAD</text>
    <text x="${cw * 0.78 + 12}" y="30" font-size="12" fill="#1D4ED8" font-weight="700">ElectroFluid Studio</text>
    <text x="${cw * 0.78 + 12}" y="51" font-size="9" fill="#64748B" font-weight="600">REWIZJA</text>
    <text x="${cw * 0.78 + 12}" y="64" font-size="11" fill="#0F172A">${escapeXml(metadata.revision || '1.0')}</text>
  </g>
</svg>`;
}

export function exportFramedSvg(
  schematicSvg: SVGSVGElement,
  metadata: ProjectMetadata,
  bounds: { minX: number; minY: number; maxX: number; maxY: number }
): void {
  const svgStr = buildFramedSvgString(schematicSvg, metadata, bounds);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, `${slugify(metadata.name)}.svg`);
}

export function exportFramedPng(
  schematicSvg: SVGSVGElement,
  metadata: ProjectMetadata,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  scale = 2
): Promise<void> {
  return new Promise((resolve, reject) => {
    const svgStr = buildFramedSvgString(schematicSvg, metadata, bounds);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Brak kontekstu Canvas 2D'));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((pngBlob) => {
        URL.revokeObjectURL(url);
        if (pngBlob) {
          downloadBlob(pngBlob, `${slugify(metadata.name)}_2x.png`);
        }
        resolve();
      }, 'image/png');
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugify(s: string): string {
  return (s || 'schemat')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 50);
}
