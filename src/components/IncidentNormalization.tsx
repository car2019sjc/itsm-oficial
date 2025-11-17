import { useState, useRef, useMemo } from 'react';
import {
  Upload,
  FileSpreadsheet,
  Users,
  Sparkles,
  Download,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react';
import {
  readExcelFile,
  validateFiles,
  processExcelData,
  downloadExcel,
  findColumn,
  type ExcelRecord,
} from '../utils/normalization/excelNormalizer';
import type { Incident } from '../types/incident';
import { mapRowsToIncidents } from '../utils/incidentMapper';

interface IncidentNormalizationProps {
  onClose?: () => void;
  onApply?: (data: Incident[]) => void;
  showHeader?: boolean;
}

export function IncidentNormalization({
  onClose,
  onApply,
  showHeader = true,
}: IncidentNormalizationProps) {
  const [incidentsFile, setIncidentsFile] = useState<File | null>(null);
  const [stringsFile, setStringsFile] = useState<File | null>(null);
  const [analystsFile, setAnalystsFile] = useState<File | null>(null);
  const [analystsData, setAnalystsData] = useState<ExcelRecord[]>([]);
  const [analystsLoaded, setAnalystsLoaded] = useState(false);
  const [processedData, setProcessedData] = useState<ExcelRecord[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [stats, setStats] = useState<{
    totalIncidentes: number;
    analistasMapeados: number;
    categoriasAssociadas: number;
    stringsNaoUtilizados: number;
  } | null>(null);
  const [incidentsForDashboard, setIncidentsForDashboard] = useState<Incident[]>([]);

  const incidentsInputRef = useRef<HTMLInputElement>(null);
  const stringsInputRef = useRef<HTMLInputElement>(null);
  const analystsInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
    type: 'incidents' | 'strings' | 'analysts',
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (type === 'incidents') {
      setIncidentsFile(file);
      return;
    }

    if (type === 'strings') {
      setStringsFile(file);
      return;
    }

    setAnalystsFile(file);
    try {
      const data = await readExcelFile(file);
      if (!data.length) throw new Error('Arquivo de analistas está vazio');
      const cols = Object.keys(data[0]);
      const analistaCol = findColumn(cols, 'Analista');
      const nivelCol =
        findColumn(cols, 'Nível de Atendimento') || findColumn(cols, 'Nível');
      if (!analistaCol || !nivelCol) {
        throw new Error('O arquivo deve conter as colunas "Analista" e "Nível".');
      }
      setAnalystsData(data);
      setAnalystsLoaded(true);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao carregar tabela de analistas',
      );
      setAnalystsLoaded(false);
      setAnalystsData([]);
    }
  };

  const handleProcess = async () => {
    if (!incidentsFile || !stringsFile) {
      setError('Selecione os arquivos de incidentes e strings antes de processar.');
      return;
    }
    if (!analystsLoaded || !analystsFile) {
      setError('Envie a tabela de analistas (colunas "Analista" e "Nível") antes de processar.');
      return;
    }
    setIsProcessing(true);
    setError(null);
    setSuccess(false);
    try {
      const [incidents, strings] = await Promise.all([
        readExcelFile(incidentsFile),
        readExcelFile(stringsFile),
      ]);
      const validation = validateFiles(incidents, strings, analystsData);
      if (!validation.isValid || !validation.columns) {
        setError(validation.errors.join('\n'));
        return;
      }
      const { processedData, stats } = processExcelData(
        incidents,
        strings,
        analystsData,
        validation.columns,
      );
      setProcessedData(processedData);
      setStats(stats);
      setSuccess(true);
      const mapped = await mapRowsToIncidents(processedData);
      setIncidentsForDashboard(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar arquivos');
    } finally {
      setIsProcessing(false);
    }
  };

  const sample = useMemo(() => processedData.slice(0, 5), [processedData]);

  return (
    <div className="bg-[#111827] text-white rounded-2xl p-6 space-y-6 border border-white/10">
      {showHeader && (
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <p className="text-sm text-indigo-300">Normalização de Dados</p>
            <h2 className="text-2xl font-semibold">Refinamento de Incidentes</h2>
            <p className="text-sm text-gray-400">
              Faça upload das planilhas e aplique a normalização antes de alimentar os
              indicadores.
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-indigo-500/40 bg-white/5 p-4">
          <FileSpreadsheet className="h-8 w-8 text-indigo-300 mb-3" />
          <h3 className="font-medium">Incidentes</h3>
          <p className="text-sm text-gray-400 mb-3">
            Short description, Assigned to, Number...
          </p>
          <button
            onClick={() => incidentsInputRef.current?.click()}
            className="w-full rounded-lg bg-indigo-500/80 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold"
          >
            Selecionar arquivo
          </button>
          {incidentsFile && (
            <p className="mt-2 text-xs text-green-300">{incidentsFile.name}</p>
          )}
          <input
            ref={incidentsInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleFileChange(e, 'incidents')}
            className="hidden"
          />
        </div>

        <div className="rounded-xl border border-emerald-500/40 bg-white/5 p-4">
          <Sparkles className="h-8 w-8 text-emerald-300 mb-3" />
          <h3 className="font-medium">Strings Associadas</h3>
          <p className="text-sm text-gray-400 mb-3">Coluna “Strings” obrigatória.</p>
          <button
            onClick={() => stringsInputRef.current?.click()}
            className="w-full rounded-lg bg-emerald-500/80 hover:bg-emerald-500 px-4 py-2 text-sm font-semibold"
          >
            Selecionar arquivo
          </button>
          {stringsFile && (
            <p className="mt-2 text-xs text-green-300">{stringsFile.name}</p>
          )}
          <input
            ref={stringsInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleFileChange(e, 'strings')}
            className="hidden"
          />
        </div>

        <div className="rounded-xl border border-cyan-500/40 bg-white/5 p-4">
          <Users className="h-8 w-8 text-cyan-300 mb-3" />
          <h3 className="font-medium">Tabela de Analistas</h3>
          <p className="text-sm text-gray-400 mb-3">
            Inclua colunas “Analista” e “Nível” para mapear funções.
          </p>
          <button
            onClick={() => analystsInputRef.current?.click()}
            className="w-full rounded-lg bg-cyan-500/80 hover:bg-cyan-500 px-4 py-2 text-sm font-semibold"
          >
            {analystsLoaded ? 'Atualizar tabela' : 'Selecionar arquivo'}
          </button>
          {analystsFile && (
            <p className="mt-2 text-xs text-green-300">{analystsFile.name}</p>
          )}
          <input
            ref={analystsInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleFileChange(e, 'analysts')}
            className="hidden"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-100">
          <div className="font-semibold mb-1 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Houve um problema
          </div>
          <pre className="whitespace-pre-wrap text-xs text-red-100/80">{error}</pre>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          onClick={handleProcess}
          disabled={isProcessing}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold shadow disabled:opacity-50"
        >
          <Upload className="h-4 w-4" />
          {isProcessing ? 'Processando...' : 'Processar arquivos'}
        </button>

        <button
          onClick={() => downloadExcel(processedData, 'incidentes_normalizados.xlsx')}
          disabled={!processedData.length}
          className="inline-flex items-center gap-2 rounded-lg bg-green-500/80 px-4 py-2 text-sm font-semibold disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          Baixar resultado
        </button>
      </div>

      {success && stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="rounded-lg border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-gray-300">Incidentes</p>
            <p className="text-2xl font-semibold">{stats.totalIncidentes}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-gray-300">Analistas mapeados</p>
            <p className="text-2xl font-semibold">{stats.analistasMapeados}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-gray-300">Strings associadas</p>
            <p className="text-2xl font-semibold">{stats.categoriasAssociadas}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-gray-300">Strings não utilizados</p>
            <p className="text-2xl font-semibold">{stats.stringsNaoUtilizados}</p>
          </div>
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-300" />
            <div>
              <p className="font-semibold">Processamento concluído</p>
              <p className="text-sm text-emerald-100">
                Dados prontos para importação no dashboard.
              </p>
            </div>
          </div>
          {onApply && incidentsForDashboard.length > 0 && (
            <button
              onClick={() => onApply(incidentsForDashboard)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400"
            >
              <Upload className="h-4 w-4" />
              Aplicar no dashboard
            </button>
          )}
        </div>
      )}

      {sample.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <p className="text-sm text-gray-300 mb-3">
            Prévia dos primeiros registros normalizados
          </p>
          <div className="overflow-auto rounded-lg border border-white/5">
            <table className="w-full text-xs text-gray-200">
              <thead className="bg-white/5 text-left uppercase tracking-wide text-[10px] text-gray-400">
                <tr>
                  {Object.keys(sample[0]).slice(0, 6).map((key) => (
                    <th key={key} className="px-3 py-2 whitespace-nowrap">
                      {key}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sample.map((row, idx) => (
                  <tr key={idx} className="odd:bg-white/5">
                    {Object.values(row)
                      .slice(0, 6)
                      .map((value, valueIdx) => (
                        <td key={valueIdx} className="px-3 py-2">
                          {String(value)}
                        </td>
                      ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

