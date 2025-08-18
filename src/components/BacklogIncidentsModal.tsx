import React, { useMemo, useState } from 'react';
import { parseISO, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { X, ExternalLink } from 'lucide-react';
import { Incident } from '../types/incident';
import { IncidentDetails } from './IncidentDetails';

interface BacklogIncidentsModalProps {
  incidents: Incident[];
  onClose: () => void;
}

const isIncidentClosed = (state: string | undefined | null): boolean => {
  const s = (state || '').toLowerCase().trim();
  return (
    s.includes('closed') ||
    s.includes('resolved') ||
    s.includes('cancel') ||
    s.includes('fechado') ||
    s.includes('resolvido') ||
    s.includes('cancelado')
  );
};

const isBacklogState = (state: string | undefined | null): boolean => {
  const s = (state || '').toLowerCase().trim();
  const allowed = [
    'new',
    'assigned',
    'in progress',
    'on hold',
    'novo',
    'atribu',
    'em andamento',
    'em progresso',
    'aguardando',
    'pendente'
  ];
  return allowed.some(w => s.includes(w));
};

export function BacklogIncidentsModal({ incidents, onClose }: BacklogIncidentsModalProps) {
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  const backlogIncidents = useMemo(() => {
    return incidents.filter(i => isBacklogState(i.State) && !isIncidentClosed(i.State));
  }, [incidents]);

  const formatDate = (dateStr: string) => {
    try {
      return format(parseISO(dateStr), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
    } catch (e) {
      return 'Data inválida';
    }
  };

  const getStatusColor = (state: string | undefined) => {
    const s = (state || '').toLowerCase();
    if (s.includes('hold') || s.includes('aguard') || s.includes('pend')) return 'bg-yellow-500/20 text-yellow-300';
    if (s.includes('progress') || s.includes('assigned') || s.includes('novo') || s.includes('new')) return 'bg-blue-500/20 text-blue-300';
    return 'bg-gray-500/20 text-gray-300';
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
      <div className="bg-[#151B2B] rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden">
        <div className="p-6 border-b border-gray-700 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">Incidentes em Backlog</h2>
            <p className="text-gray-400 mt-1">{backlogIncidents.length} chamados encontrados</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-[#1C2333] rounded-lg transition-colors" aria-label="Fechar">
            <X className="h-5 w-5 text-gray-400 hover:text-white" />
          </button>
        </div>

        <div className="overflow-auto max-h-[calc(90vh-120px)]">
          <table className="w-full">
            <thead className="bg-[#1C2333] sticky top-0">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-400">Número</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-400">Aberto</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-400">Descrição</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-400">Grupo</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-400">Responsável</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-400">Prioridade</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-400">Estado</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-400"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {backlogIncidents.map((incident) => (
                <tr key={incident.Number} className="hover:bg-[#1C2333] transition-colors">
                  <td className="px-4 py-3 text-sm text-white">{incident.Number}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{formatDate(incident.Opened)}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{incident.ShortDescription}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{incident.AssignmentGroup || '-'}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{incident.AssignedTo || '-'}</td>
                  <td className="px-4 py-3 text-sm text-gray-300">{incident.Priority || '-'}</td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(incident.State)}`}>
                      {incident.State}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <button onClick={() => setSelectedIncident(incident)} className="text-indigo-400 hover:text-indigo-300 transition-colors" aria-label="Detalhes">
                      <ExternalLink className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedIncident && (
        <IncidentDetails incident={selectedIncident} onClose={() => setSelectedIncident(null)} />
      )}
    </div>
  );
}


