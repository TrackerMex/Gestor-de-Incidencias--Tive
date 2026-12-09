import ExcelJS from 'exceljs';
import type { ExportWorkbookWriter } from '@/incidents/domain/incident-export.ts';

/** Escritor `.xlsx` con `exceljs@4.4.0` (R4). Las celdas ya vienen sanitizadas del dominio. */
export class ExcelExportWorkbook implements ExportWorkbookWriter {
  async write(header: readonly string[], rows: readonly (readonly string[])[]): Promise<Uint8Array> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Tive';
    const sheet = workbook.addWorksheet('Incidencias');
    sheet.addRow([...header]);
    for (const row of rows) sheet.addRow([...row]);
    sheet.columns.forEach((column) => {
      column.width = 22;
    });
    const buffer = await workbook.xlsx.writeBuffer();
    return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer as ArrayBuffer);
  }
}

/** Lee un `.xlsx` generado para inspeccionar celdas en tests (R5). */
export async function readExportCells(buffer: Uint8Array): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  const loaded = await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = loaded.getWorksheet('Incidencias');
  if (sheet === undefined) throw new Error('hoja Incidencias ausente');
  const out: string[][] = [];
  sheet.eachRow((row) => {
    const values = row.values;
    if (!Array.isArray(values)) return;
    out.push(values.slice(1).map((value) => (typeof value === 'string' ? value : (value?.toString() ?? ''))));
  });
  return out;
}
