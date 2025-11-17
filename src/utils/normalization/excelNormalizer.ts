import * as XLSX from 'xlsx';

// Utilitário para normalizar textos (remove acentos, espaços extras e caixa)
function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function findColumn(columns: string[], target: string): string | null {
  const normalizedTarget = normalizeText(target);
  for (const col of columns) {
    if (normalizeText(col) === normalizedTarget) {
      return col;
    }
  }
  return null;
}

export type ExcelRecord = Record<string, any>;

export const readExcelFile = async (file: File): Promise<ExcelRecord[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const data = event.target?.result;
        if (!data) {
          reject(new Error('Falha ao ler arquivo'));
          return;
        }
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
          defval: '',
        });
        resolve(worksheet);
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => reject(new Error('Erro ao ler arquivo'));

    reader.readAsBinaryString(file);
  });
};

interface ValidationResult {
  isValid: boolean;
  errors: string[];
  columns?: {
    shortDescCol?: string | null;
    assignedToCol?: string | null;
    numberCol?: string | null;
    openedCol?: string | null;
    updatedCol?: string | null;
    stringsCol?: string | null;
    analistaCol?: string | null;
    nivelCol?: string | null;
    activeCol?: string | null;
  };
}

export const validateFiles = (
  incidentes: ExcelRecord[],
  strings: ExcelRecord[],
  analistas: ExcelRecord[],
): ValidationResult => {
  const errors: string[] = [];
  const columns: ValidationResult['columns'] = {};

  if (!incidentes.length) {
    errors.push('Arquivo de incidentes está vazio');
  } else {
    const cols = Object.keys(incidentes[0]);
    columns.shortDescCol = findColumn(cols, 'Short description');
    columns.assignedToCol = findColumn(cols, 'Assigned to');
    columns.numberCol = findColumn(cols, 'Number');
    columns.openedCol = findColumn(cols, 'Opened');
    columns.updatedCol = findColumn(cols, 'Updated');
    if (!columns.shortDescCol)
      errors.push('Arquivo de incidentes não possui coluna "Short description"');
    if (!columns.assignedToCol)
      errors.push('Arquivo de incidentes não possui coluna "Assigned to"');
  }

  if (!strings.length) {
    errors.push('Arquivo de strings está vazio');
  } else {
    const cols = Object.keys(strings[0]);
    columns.stringsCol = findColumn(cols, 'Strings');
    if (!columns.stringsCol)
      errors.push('Arquivo de strings não possui coluna "Strings"');
  }

  if (!analistas.length) {
    errors.push('Arquivo de analistas está vazio');
  } else {
    const cols = Object.keys(analistas[0]);
    columns.analistaCol = findColumn(cols, 'Analista');
    columns.nivelCol =
      findColumn(cols, 'Nível de Atendimento') || findColumn(cols, 'Nível');
    columns.activeCol = findColumn(cols, 'Active');
    if (!columns.analistaCol)
      errors.push('Arquivo de analistas não possui coluna "Analista"');
    if (!columns.nivelCol)
      errors.push('Arquivo de analistas não possui coluna "Nível de Atendimento"');
  }

  return { isValid: errors.length === 0, errors, columns };
};

function formatDate(value: any): string {
  if (!value) return '';
  let date: Date;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (!parsed || parsed.y === undefined) return String(value);
    date = new Date(parsed.y, parsed.m - 1, parsed.d, parsed.H, parsed.M, parsed.S);
  } else {
    const parsed = new Date(value);
    if (isNaN(parsed.getTime())) return String(value);
    date = parsed;
  }
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

const normalizeAnalistaName = (name: string): string =>
  name
    .toLowerCase()
    .replace(/\s*-\s*contractor\s*$/i, '')
    .replace(/\s*,\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const normalizeSearchString = (str: string): string =>
  str
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

const simpleSimilarity = (a: string, b: string): number => {
  const aParts = a.split(' ');
  const bParts = b.split(' ');
  let matches = 0;
  for (const partA of aParts) {
    for (const partB of bParts) {
      if (
        partA &&
        partB &&
        (partA === partB || partA.includes(partB) || partB.includes(partA))
      ) {
        matches++;
      }
    }
  }
  return matches / Math.max(aParts.length, bParts.length);
};

interface ProcessResult {
  processedData: ExcelRecord[];
  stats: {
    totalIncidentes: number;
    analistasMapeados: number;
    categoriasAssociadas: number;
    stringsNaoUtilizados: number;
  };
}

export const processExcelData = (
  incidentes: ExcelRecord[],
  strings: ExcelRecord[],
  analistas: ExcelRecord[],
  columns: NonNullable<ValidationResult['columns']>,
): ProcessResult => {
  const stringsMap = new Map<string, string>();
  strings.forEach((row) => {
    const original = String(row[columns.stringsCol!] || '').trim();
    const normalized = normalizeSearchString(original);
    if (normalized) stringsMap.set(normalized, original);
  });

  const analistasMap = new Map<string, { nome: string; nivel: string; active: boolean }>();
  analistas.forEach((row) => {
    const nomeOriginal = String(row[columns.analistaCol!] || '').trim();
    const nomeNormalizado = normalizeAnalistaName(nomeOriginal);
    if (nomeNormalizado) {
      analistasMap.set(nomeNormalizado, {
        nome: nomeOriginal,
        nivel: row[columns.nivelCol!] || '',
        active: row[columns.activeCol!] ?? true,
      });
    }
  });

  const processedData = incidentes.map((incidente) => {
    const shortDescription = String(incidente[columns.shortDescCol!] || '').toLowerCase();
    const assignedToRaw = incidente[columns.assignedToCol!];
    const assignedTo = normalizeAnalistaName(String(assignedToRaw || ''));

    let stringAssociado = '';
    const normalizedDesc = normalizeSearchString(shortDescription);
    for (const [normalized, original] of stringsMap.entries()) {
      if (normalized && normalizedDesc.includes(normalized)) {
        stringAssociado = original;
        break;
      }
    }
    if (!stringAssociado) {
      const descWords = normalizedDesc.split(/[-\s]/).filter(Boolean);
      for (const [normalized, original] of stringsMap.entries()) {
        const stringWords = normalized.split(/[-\s]/).filter(Boolean);
        const match = stringWords.every((sw) =>
          descWords.some((dw) => dw.includes(sw) || sw.includes(dw)),
        );
        if (match) {
          stringAssociado = original;
          break;
        }
      }
    }

    let funcaoAssociada = '';
    if (assignedToRaw && assignedTo.trim()) {
      let analistaData = analistasMap.get(assignedTo);
      if (!analistaData) {
        let bestMatch: { nome: string; nivel: string; active: boolean } | null = null;
        let bestScore = 0;
        for (const [nomeNormalizado, data] of analistasMap.entries()) {
          const score = simpleSimilarity(nomeNormalizado, assignedTo);
          if (score > bestScore && score >= 0.5) {
            bestScore = score;
            bestMatch = data;
          }
        }
        if (bestMatch) analistaData = bestMatch;
      }
      if (analistaData && analistaData.active) {
        funcaoAssociada = analistaData.nivel;
      }
    }

    const newRow: ExcelRecord = {
      ...incidente,
      'String Associado': stringAssociado,
      'Função Associada': funcaoAssociada,
    };

    if (columns.openedCol && incidente[columns.openedCol]) {
      newRow[columns.openedCol] = formatDate(incidente[columns.openedCol]);
    }
    if (columns.updatedCol && incidente[columns.updatedCol]) {
      newRow[columns.updatedCol] = formatDate(incidente[columns.updatedCol]);
    }

    return newRow;
  });

  const stringsAssociados = new Set(
    processedData.map((row) => row['String Associado']).filter(Boolean),
  );

  const stats = {
    totalIncidentes: processedData.length,
    analistasMapeados: analistasMap.size,
    categoriasAssociadas: stringsAssociados.size,
    stringsNaoUtilizados: Array.from(stringsMap.values()).filter(
      (str) => !stringsAssociados.has(str),
    ).length,
  };

  return { processedData, stats };
};

export const downloadExcel = (data: ExcelRecord[], fileName: string): void => {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Dados Processados');
  XLSX.writeFile(workbook, fileName);
};


