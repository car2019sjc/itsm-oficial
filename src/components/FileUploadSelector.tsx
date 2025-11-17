import { useState, useCallback } from 'react';
import { AlertCircle, Info, FileText, Check, Loader2, UserCog } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import * as XLSX from 'xlsx';
import type { Incident } from '../types/incident';
import type { Request } from '../types/request';
import { TemplateDownload } from './TemplateDownload';
import { AnalystMappingConfig } from './AnalystMappingConfig';
import { IncidentNormalization } from './IncidentNormalization';

interface FileUploadSelectorProps {
  onSelectIncidents: (data: Incident[]) => void;
  onSelectRequests: (data: Request[]) => void;
}

export function FileUploadSelector({
  onSelectIncidents,
  onSelectRequests,
}: FileUploadSelectorProps) {
  const [incidentsLoaded, setIncidentsLoaded] = useState(false);
  const [requestsLoaded, setRequestsLoaded] = useState(false);
  const [isUploadingRequests, setIsUploadingRequests] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showMappingConfig, setShowMappingConfig] = useState(false);

  const handleNormalizedIncidents = (data: Incident[]) => {
    onSelectIncidents(data);
    setIncidentsLoaded(true);
    setError(null);
  };

  const processRequestData = useCallback(async (data: any[]): Promise<Request[]> => {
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

    const totalRows = data.length;
    const processedRequests: Request[] = [];

    for (let i = 0; i < totalRows; i++) {
      const row = data[i];
      setProgress(Math.round(((i + 1) / totalRows) * 100));

      if (!row || typeof row !== 'object' || Object.keys(row).length === 0) {
        continue;
      }

      if (i === 0) {
        console.log('=== COLUNAS DISPONÍVEIS NO CSV (REQUISIÇÕES) ===');
        console.log('Colunas encontradas:', Object.keys(row));
        console.log(
          'Valor do campo RequestedForName mapeado:',
          findColumnValue(row, columnMappings.requestedForName),
        );
        console.log('Mapeamentos esperados para RequestedForName:', columnMappings.requestedForName);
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

      if (request.Number) {
        processedRequests.push(request);
      }

      if (i % 100 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }

    return processedRequests;
  }, []);

  const handleRequestFile = async (file: File) => {
    try {
      setIsUploadingRequests(true);
      setError(null);
      setProgress(0);

      const data = await new Promise<any[]>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const binaryStr = event.target?.result;
            const workbook = XLSX.read(binaryStr, { type: 'binary' });
            if (!workbook.SheetNames.length) throw new Error('Arquivo Excel vazio');
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const rawData = XLSX.utils.sheet_to_json(worksheet, {
              raw: false,
              defval: '',
              header: 1,
            });
            if (!rawData || !Array.isArray(rawData) || rawData.length <= 1) {
              throw new Error('Arquivo não contém dados válidos');
            }
            const headers = rawData[0];
            if (!Array.isArray(headers) || headers.length === 0) {
              throw new Error('Cabeçalhos não encontrados no arquivo');
            }
            const parsed = rawData.slice(1).map((row: any) => {
              const obj: any = {};
              headers.forEach((header: string, index: number) => {
                if (header) obj[header] = row[index] || '';
              });
              return obj;
            });
            resolve(parsed);
          } catch (err) {
            reject(err);
          }
        };
        reader.onerror = () => reject(new Error('Erro ao ler o arquivo'));
        reader.readAsBinaryString(file);
      });

      const processedData = await processRequestData(data);
      onSelectRequests(processedData);
      setRequestsLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar o arquivo Excel');
    } finally {
      setIsUploadingRequests(false);
      setProgress(100);
    }
  };

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: async (acceptedFiles) => {
      if (!incidentsLoaded) return;
      const file = acceptedFiles[0];
      if (file) {
        await handleRequestFile(file);
      }
    },
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
    },
    maxFiles: 1,
    noClick: true,
    noKeyboard: true,
    disabled: !incidentsLoaded,
  });

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="text-center space-y-6">
        <div className="flex flex-col items-center justify-center">
          <img src="/onset-logo.svg" alt="OnSet Logo" className="h-32 w-auto mb-2" />
          <h1 className="text-3xl font-bold text-white mb-1">IT Operations Dashboard</h1>
          <p className="text-gray-400">Conectando Inteligência e Tecnologia</p>
        </div>
        <div className="bg-[#151B2B] p-6 rounded-lg">
          <p className="text-gray-300 leading-relaxed">
            Para acessar o dashboard, normalize os incidentes, aplique o resultado e, em seguida,
            carregue o arquivo de requisições.
          </p>
        </div>
      </div>

      <div className="bg-[#151B2B] p-6 rounded-lg space-y-4 border border-white/5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-indigo-300 uppercase tracking-wider">Etapa 1</p>
            <h2 className="text-xl font-semibold text-white">Normalização de Incidentes</h2>
            <p className="text-gray-400 text-sm">
              Combine incidentes com Strings e Analistas antes de alimentar o dashboard.
            </p>
          </div>
          {incidentsLoaded && (
            <div className="flex items-center gap-2 text-green-400">
              <Check className="h-5 w-5" />
              <span className="text-sm">Incidentes prontos</span>
            </div>
          )}
        </div>

        <IncidentNormalization onApply={handleNormalizedIncidents} showHeader={false} />
      </div>

      <div
        className={`bg-[#151B2B] p-8 rounded-lg text-left border ${
          requestsLoaded ? 'border-green-500/50' : 'border-white/5'
        }`}
      >
        <div className="flex items-center gap-4 mb-4">
          <div className="p-3 bg-blue-500/10 rounded-lg">
            <FileText className="h-8 w-8 text-blue-500" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-white">Requisições</h2>
            <p className="text-gray-400">Disponível após a normalização.</p>
          </div>
          {requestsLoaded && (
            <div className="ml-auto p-2 bg-green-500/20 rounded-full">
              <Check className="h-6 w-6 text-green-500" />
            </div>
          )}
        </div>

        {requestsLoaded ? (
          <div className="bg-green-900/30 border border-green-500/30 rounded-lg p-4 text-left space-y-4">
            <h3 className="text-lg font-semibold text-green-300">Dados carregados com sucesso</h3>
            <div className="flex items-center gap-2 text-green-200">
              <Check className="h-5 w-5" />
              <span>Requests processados e prontos para análise.</span>
            </div>
            <button
              onClick={() => incidentsLoaded && open()}
              className="w-full mt-2 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-semibold transition"
            >
              Selecionar outro arquivo
            </button>
          </div>
        ) : (
          <div
            className={`border-2 border-dashed rounded-lg p-6 text-center ${
              incidentsLoaded ? 'border-blue-500/60' : 'border-gray-600 opacity-60'
            }`}
          >
            <div
              {...getRootProps()}
              className={`cursor-pointer ${isDragActive ? 'border-blue-500 bg-blue-500/10' : ''}`}
            >
              <input {...getInputProps()} />
              <div className="space-y-4">
                <div className="flex flex-col items-center gap-3 text-gray-400">
                  <FileText className="h-10 w-10 text-blue-500" />
                  <p className="text-sm">
                    {incidentsLoaded
                      ? 'Arraste e solte o arquivo Excel de requisições ou clique em “Selecionar arquivo”.'
                      : 'Finalize a normalização dos incidentes para habilitar esta etapa.'}
                  </p>
                </div>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => incidentsLoaded && open()}
                    disabled={!incidentsLoaded}
                    className={`w-full flex items-center justify-center gap-2 py-3 rounded-lg font-semibold transition ${
                      incidentsLoaded
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    Selecionar arquivo de requisições
                  </button>
                  <TemplateDownload type="requests" />
                </div>
              </div>
            </div>
          </div>
        )}

        {isUploadingRequests && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-400">Processando...</span>
              <span className="text-blue-300">{progress}%</span>
            </div>
            <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {incidentsLoaded && requestsLoaded && (
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 text-center">
          <Check className="h-8 w-8 text-green-500 mx-auto mb-2" />
          <h3 className="text-lg font-semibold text-green-400 mb-2">Carregamento Completo!</h3>
          <p className="text-gray-300">
            Ambos os datasets foram carregados com sucesso. O dashboard será liberado
            automaticamente.
          </p>
          <div className="mt-4 flex items-center justify-center">
            <Loader2 className="h-5 w-5 text-white animate-spin mr-2" />
            <span className="text-white">Preparando dashboards</span>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="text-sm font-medium text-red-400">Erro ao carregar arquivo</h3>
              <p className="text-sm text-red-300 mt-1">{error}</p>
            </div>
          </div>
        </div>
      )}

      {showMappingConfig && (
        <AnalystMappingConfig onClose={() => setShowMappingConfig(false)} />
      )}
    </div>
  );
}
 
