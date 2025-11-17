import type { Incident } from '../types/incident';

const columnMappings = {
  number: [
    'Number',
    'Incident Number',
    'ID',
    'Reference',
    'IncidentNumber',
    'Número',
    'Numero',
    'Chamado',
    'Ticket',
  ],
  opened: [
    'Opened',
    'Created Date',
    'Open Date',
    'Start Date',
    'Created',
    'Data Abertura',
    'Data',
    'Data Criação',
    'Início',
  ],
  description: [
    'Short description',
    'Description',
    'Details',
    'Summary',
    'Descrição',
    'Descricao',
    'Resumo',
    'C',
  ],
  caller: [
    'Request item [Catalog Task] Requested for Name',
    'Requested for Name',
    'Caller',
    'Reported By',
    'Created By',
    'Requestor',
    'Solicitante',
    'Usuario',
    'Usuário',
    'D',
  ],
  priority: ['Priority', 'Incident Priority', 'Urgency', 'Prioridade', 'Urgência'],
  state: ['State', 'Status', 'Current State', 'Estado', 'Situação'],
  category: ['Category', 'Incident Category', 'Type', 'Categoria', 'Tipo'],
  subcategory: ['Subcategory', 'Sub Category', 'Sub-Category', 'Subcategoria', 'Sub-Categoria'],
  assignmentGroup: [
    'Assignment group',
    'Assigned Group',
    'Team',
    'Grupo',
    'Grupo Atribuído',
    'G',
  ],
  assignedTo: ['Assigned to', 'Assigned To', 'Owner', 'Atribuído para', 'Atribuido para', 'Responsável'],
  updated: ['Updated', 'Last Modified Date', 'Modified Date', 'Data Atualização', 'Última Atualização'],
  updatedBy: ['Updated by', 'Last Modified By', 'Modified By', 'Atualizado por', 'Modificado por'],
  businessImpact: ['Business impact', 'Impact', 'Severity', 'Impacto', 'Severidade'],
  responseTime: ['Response Time', 'Resolution Time', 'Time to Resolve', 'Tempo Resposta', 'Tempo de Resolução'],
  location: ['Location', 'Site', 'Local', 'Localidade', 'Localização'],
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
  stringAssociado: ['String Associado', 'StringAssociado'],
  funcaoAssociada: ['Função Associada', 'Funcao Associada', 'FuncaoAssociada'],
};

const sanitize = (value: string) => {
  if (!value) return '';
  return String(value)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/["'`´]/g, '')
    .replace(/[^\w\sÀ-ÿ-]/g, '')
    .trim();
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

interface MapOptions {
  onProgress?: (progress: number) => void;
}

export async function mapRowsToIncidents(
  data: any[],
  options: MapOptions = {},
): Promise<Incident[]> {
  const totalRows = data.length;
  const processedIncidents: Incident[] = [];

  for (let i = 0; i < totalRows; i++) {
    const row = data[i];
    options.onProgress?.(Math.round(((i + 1) / totalRows) * 100));

    if (!row || typeof row !== 'object' || Object.keys(row).length === 0) {
      continue;
    }

    const incident: Incident = {
      Number: findColumnValue(row, columnMappings.number),
      Opened: findColumnValue(row, columnMappings.opened),
      ShortDescription: findColumnValue(row, columnMappings.description),
      Caller: findColumnValue(row, columnMappings.caller),
      Priority: findColumnValue(row, columnMappings.priority),
      State: findColumnValue(row, columnMappings.state),
      Category: findColumnValue(row, columnMappings.category),
      Subcategory: findColumnValue(row, columnMappings.subcategory),
      AssignmentGroup: findColumnValue(row, columnMappings.assignmentGroup),
      AssignedTo: findColumnValue(row, columnMappings.assignedTo),
      Updated: findColumnValue(row, columnMappings.updated),
      UpdatedBy: findColumnValue(row, columnMappings.updatedBy),
      BusinessImpact: findColumnValue(row, columnMappings.businessImpact),
      ResponseTime: findColumnValue(row, columnMappings.responseTime) || '0',
      Location: findColumnValue(row, columnMappings.location),
      CommentsAndWorkNotes: findColumnValue(row, columnMappings.commentsAndWorkNotes),
      StringAssociado: sanitize(findColumnValue(row, columnMappings.stringAssociado)),
      FuncaoAssociada: sanitize(findColumnValue(row, columnMappings.funcaoAssociada)),
    };

    if (incident.Number && incident.Opened && incident.Priority && incident.State) {
      processedIncidents.push(incident);
    }

    if (i % 100 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  return processedIncidents;
}


