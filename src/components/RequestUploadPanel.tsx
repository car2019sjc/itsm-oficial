import { useRef, useState } from 'react';
import { Upload, FileText, AlertTriangle } from 'lucide-react';
import * as XLSX from 'xlsx';
import type { Request } from '../types/request';

interface RequestUploadPanelProps {
  disabled?: boolean;
  onDataLoaded: (data: Request[]) => void;
}

const columnMappings = {
  number: ['Number', 'Request Number', 'ID', 'Reference', 'RequestNumber', 'Número', 'Numero', 'Chamado', 'Ticket'],
  opened: ['Opened', 'Open', 'Created Date', 'Open Date', 'Start Date', 'Created', 'Data Abertura', 'Data', 'Data Criação', 'Início'],
  shortDescription: ['Short description', 'Summary', 'Resumo', 'Descrição Curta', 'Descricao Curta'],
  description: ['Description', 'Details', 'Full Description', 'Descrição', 'Descricao', 'Descrição Completa', 'Descricao Completa'],
  requestItem: ['Request item [Catalog Task]', 'Catalog Task', 'Item Catálogo', 'Item', 'Tipo de Solicitação'],
  requestedForName: ['Requested for Name', 'Requested For', 'Solicitado Para', 'Solicitante', 'Usuario', 'Usuário'],
  priority: ['Priority', 'Request Priority', 'Urgency', 'Prioridade', 'Urgência'],
  state: ['State', 'Status', 'Current State', 'Estado', 'Situação'],
  assignmentGroup: ['Assignment group', 'Assigned Group', 'Team', 'Grupo', 'Grupo Atribuído', 'Localidade'],
  assignedTo: ['Assigned to', 'Assigned To', 'Owner', 'Atribuído para', 'Atribuido para', 'Responsável'],
  updated: ['Updated', 'Last Modified Date', 'Modified Date', 'Data Atualização', 'Última Atualização'],
  updatedBy: ['Updated by', 'Last Modified By', 'Modified By', 'Atualizado por', 'Modificado por'],
  commentsAndWorkNotes: [
    'Comments and Work notes',
    'Work notes',
    'Additional comments',
    'Comments',
    'Work Notes',
    'Comentários',
    'Notas de Trabalho',
    'Observações',
    'Notas',
    'Comentarios',
    'Notas de trabalho',
  ],
  businessImpact: ['Business impact', 'Impact', 'Severity', 'Impacto', 'Severidade'],
};

const findColumnValue = (row: any, mappings: string[]): string => {
  for (const mapping of mappings) {
    if (row[mapping] !== undefined) {
      return String(row[mapping] || '').trim();
    }
  }
  const rowKeys = Object.keys(row);
  for (const mapping of mappings) {
    const key = rowKeys.find((k) => k.toLowerCase() === mapping.toLowerCase());
    if (key && row[key] !== undefined) {
      return String(row[key] || '').trim();
    }
  }
  return '';
};

const readSpreadsheet = (file: File): Promise<any[]> =>
  new Promise((resolve, reject) => {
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
        const worksheet = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
        resolve(worksheet);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(new Error('Erro ao processar arquivo'));
    reader.readAsBinaryString(file);
  });

const parseRequestData = async (rows: any[]): Promise<Request[]> => {
  const totalRows = rows.length;
  const processed: Request[] = [];

  for (let i = 0; i < totalRows; i++) {
    const row = rows[i];
    if (!row || typeof row !== 'object' || Object.keys(row).length === 0) {
      continue;
    }

    const request: Request = {
      Number: findColumnValue(row, columnMappings.number),
      Opened: findColumnValue(row, columnMappings.opened),
      ShortDescription: findColumnValue(row, columnMappings.shortDescription),
      Description: findColumnValue(row, columnMappings.description),
      RequestItem: findColumnValue(row, columnMappings.requestItem),
      RequestedForName: findColumnValue(row, columnMappings.requestedForName),
      Priority: findColumnValue(row, columnMappings.priority),
      State: findColumnValue(row, columnMappings.state),
      AssignmentGroup: findColumnValue(row, columnMappings.assignmentGroup),
      AssignedTo: findColumnValue(row, columnMappings.assignedTo),
      Updated: findColumnValue(row, columnMappings.updated),
      UpdatedBy: findColumnValue(row, columnMappings.updatedBy),
      CommentsAndWorkNotes: findColumnValue(row, columnMappings.commentsAndWorkNotes),
      BusinessImpact: findColumnValue(row, columnMappings.businessImpact),
    };

    if (!request.Number || !request.Opened) {
      continue;
    }

    processed.push(request);
  }

  if (!processed.length) {
    throw new Error('Nenhuma requisição válida encontrada no arquivo');
  }

  return processed;
};

export function RequestUploadPanel({ disabled, onDataLoaded }: RequestUploadPanelProps) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleProcess = async () => {
    if (!file) {
      setError('Selecione um arquivo de requisições.');
      return;
    }
    setError(null);
    setSuccess(false);
    setIsProcessing(true);
    try {
      const rows = await readSpreadsheet(file);
      const requests = await parseRequestData(rows);
      onDataLoaded(requests);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar o arquivo.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="bg-[#111827] text-white rounded-2xl p-6 space-y-4 border border-white/10">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm text-indigo-300">Requisições</p>
          <h2 className="text-2xl font-semibold">Carregar Planilha de Requests</h2>
          <p className="text-sm text-gray-400">
            Após normalizar os incidentes, importe as requisições para liberar o dashboard.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3">
        <FileText className="h-10 w-10 text-indigo-300" />
        <p className="text-sm text-gray-300">
          Formato suportado: .xlsx, .xls, .csv. Certifique-se de que contém as colunas padrão
          (Number, Opened, Short description, etc.).
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => inputRef.current?.click()}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold disabled:opacity-50"
            disabled={disabled}
          >
            Selecionar arquivo
          </button>
          <button
            onClick={handleProcess}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold disabled:opacity-50"
            disabled={disabled || isProcessing || !file}
          >
            <Upload className="h-4 w-4" />
            {isProcessing ? 'Processando...' : 'Processar requisições'}
          </button>
        </div>
        {disabled && (
          <p className="text-xs text-yellow-200">
            Primeiro normalize os incidentes para liberar o upload de requisições.
          </p>
        )}
        {file && !disabled && (
          <p className="text-xs text-green-300">Selecionado: {file.name}</p>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="hidden"
        />
      </div>

  ... (truncated due to length)

