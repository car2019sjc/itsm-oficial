import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Send, MessageSquare, Sparkles, Loader2 } from 'lucide-react';
import OpenAI from 'openai';
import type { Incident } from '../types/incident';
import { normalizePriority } from '../utils/incidentUtils';
import { getShiftFromTime, getShiftName } from '../utils/shiftUtils';
import { resolveAnalyst } from '../utils/analystResolver';
import { normalizeLocationName } from '../utils/locationUtils';

interface Message {
  role: 'assistant' | 'user';
  content: string;
}

interface AIIncidentChatProps {
  incidents: Incident[];
  onClose: () => void;
  dateRange?: { start: Date; end: Date };
}

const openai = new OpenAI({
  apiKey: import.meta.env.VITE_OPENAI_API_KEY,
  dangerouslyAllowBrowser: true,
});

export function AIIncidentChat({ incidents, onClose, dateRange }: AIIncidentChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content:
        'Olá! Sou seu assistente de Operações de TI (ITIL). Faça perguntas em linguagem natural sobre os incidentes carregados. Ex.: "Quais os top grupos por P1 no período?" ou "Mostre N3 por turno no trimestre".',
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showHelper, setShowHelper] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const MAX_INCIDENTS = 400;

  const enrichedIncidents = useMemo(() => {
    const sample = incidents.length > MAX_INCIDENTS
      ? incidents
          .slice()
          .sort(() => Math.random() - 0.5)
          .slice(0, MAX_INCIDENTS)
      : incidents;

    return sample.map((i) => {
      const resolved = resolveAnalyst(i.AssignedTo || '', i.AssignmentGroup || undefined, undefined);
      const resolvedGroup = resolved.mappedGroup || normalizeLocationName(i.AssignmentGroup || '');

      // Heurística simples de nível
      const rawLevel = (i as any)['Função Associada'] || (i as any)['Nível de Atendimento'] || '';
      const levelFromIncident = typeof rawLevel === 'string' ? rawLevel : '';
      const normalizedLevel = (() => {
        const s = (resolved.mappedLevel || levelFromIncident || '').toString().trim().toUpperCase();
        if (!s) return '';
        if (/\b(N|NIVEL|NÍVEL)\s*1\b/.test(s) || /^1$/.test(s)) return 'N1';
        if (/\b(N|NIVEL|NÍVEL)\s*2\b/.test(s) || /^2$/.test(s)) return 'N2';
        if (/\b(N|NIVEL|NÍVEL)\s*3\b/.test(s) || /^3$/.test(s) || /SUPORTE\s*N3/i.test(s)) return 'N3';
        if (/SUPORTE\s*N1/i.test(s)) return 'N1';
        if (/SUPORTE\s*N2/i.test(s)) return 'N2';
        return s;
      })();

      return {
        number: i.Number,
        description: i.ShortDescription,
        priority: normalizePriority(i.Priority),
        category: i.Category,
        subcategory: i.Subcategory,
        assignmentGroup: i.AssignmentGroup,
        resolvedGroup,
        assignedTo: i.AssignedTo,
        level: normalizedLevel,
        state: i.State,
        location: i.Location,
        opened: i.Opened,
        shift: getShiftFromTime(i.Opened),
      };
    });
  }, [incidents]);

  const defaultSystemPrompt = useMemo(() => {
    const range = dateRange
      ? `${dateRange.start.toISOString().slice(0, 10)} a ${dateRange.end.toISOString().slice(0, 10)}`
      : 'período atual do dashboard';
    return (
      `Você é um Especialista em ITIL e Sustentação de TI. Responda em Português (pt-BR), de forma clara e acionável.\n` +
      `Regras: \n` +
      `- Utilize APENAS o dataset fornecido (incidentsContext) para análises.\n` +
      `- Quando solicitado a contar, agrupar ou filtrar, explique brevemente o critério e mostre um resumo em tabela Markdown quando fizer sentido.\n` +
      `- Se a pergunta extrapolar os dados, responda que não há informação suficiente no conjunto disponível.\n` +
      `- Priorize métricas úteis para Operação: volumes por prioridade, grupos, turnos, níveis (N1/N2/N3), categorias; variações; top 5.\n` +
      `- Considere o período: ${range}.\n` +
      `- Nunca revele etapas internas de raciocínio; forneça apenas a resposta final.\n` +
      `- Quando listar incidentes, limite a no máximo 20 por resposta.\n`
    );
  }, [dateRange]);

  const promptTemplate = `Contexto do dataset (incidentsContext):
- Campos principais: number, opened, description, priority (normalizada P1..P4), category, subcategory, assignmentGroup, resolvedGroup (do mapeamento), level (N1/N2/N3), shift (MORNING/AFTERNOON/NIGHT), state, location.
- Aplique sempre os filtros solicitados (período, grupo, prioridade, categoria, nível, turno, analista etc.).

Responda no formato:
- Visão geral (1-2 linhas)
- Principais achados (bullets)
- Tabela (se aplicável)
- Recomendações operacionais (bullets)
`;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (userText: string) => {
    const trimmed = userText.trim();
    if (!trimmed) return;
    const newUserMsg: Message = { role: 'user', content: trimmed };
    setMessages((prev) => [...prev, newUserMsg]);
    setIsLoading(true);

    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        temperature: 0.4,
        max_tokens: 900,
        messages: [
          { role: 'system', content: defaultSystemPrompt },
          {
            role: 'user',
            content: JSON.stringify({
              instruction: trimmed,
              incidentsContext: enrichedIncidents,
              guidance: promptTemplate,
            }),
          },
        ],
      });

      const content = completion.choices?.[0]?.message?.content || 'Não foi possível gerar uma resposta agora.';
      setMessages((prev) => [...prev, { role: 'assistant', content }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Ocorreu um erro ao consultar a IA. Verifique sua conexão e a configuração da VITE_OPENAI_API_KEY.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input || isLoading) return;
    const current = input;
    setInput('');
    await sendMessage(current);
  };

  const insertStructuredPrompt = () => {
    const template = [
      'Quero analisar os incidentes considerando:',
      '- Período: (usar o período global do dashboard)',
      '- Filtros: [ex.: prioridade=P1/P2, grupo=BR-Local Sup, nível=N3, turno=Manhã, categoria=Software]',
      '- Métricas: [ex.: total, por grupo, por prioridade, por turno, por nível]',
      '- Saída: tabela com colunas (Mês, Grupo, Prioridade, Turno, Total) e um resumo com top 5 causas',
    ].join('\n');
    setInput(template);
  };

  const quickPrompts = [
    'Top 5 grupos por P1/P2 no período, com tendência mensal.',
    'Distribuição N3 por turno e prioridade; destaque anomalias.',
    'Categorias com maior crescimento mês a mês e possíveis causas.',
    'Tempo médio de resposta por prioridade e recomendações de melhoria.',
    'Incidentes por resolvedGroup considerando o mapeamento manual.',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-[#151B2B] w-11/12 max-w-6xl rounded-xl shadow-xl border border-gray-800 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-semibold text-white">Chat IA – Consultas sobre Incidentes</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Helper */}
        <div className="px-4 py-3 border-b border-gray-800 bg-[#111827]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <Sparkles className="w-4 h-4 text-yellow-400" />
              <span>Use o construtor de prompt para orientar a IA segundo ITIL.</span>
            </div>
            <button
              onClick={() => setShowHelper((v) => !v)}
              className="text-xs text-indigo-400 hover:text-indigo-300"
            >
              {showHelper ? 'Ocultar ajuda' : 'Mostrar ajuda'}
            </button>
          </div>
          {showHelper && (
            <div className="mt-2 text-sm text-gray-300 space-y-2">
              <div>
                <span className="font-medium text-gray-200">Estrutura sugerida:</span>
                <pre className="mt-1 bg-[#0B1220] p-3 rounded-md overflow-x-auto text-gray-200 whitespace-pre-wrap text-xs">
{`Objetivo: [ex.: Identificar gargalos N3 por turno]
Período: [usar calendário global]
Filtros: [prioridade, grupo (resolvedGroup), nível (N1/N2/N3), categoria, turno]
Métricas: [contagem, tendência mensal, top 5, variação %]
Saída: [tabela + bullets com recomendações operacionais]`}
                </pre>
              </div>
              <div className="flex flex-wrap gap-2">
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    onClick={() => setInput(q)}
                    className="text-xs px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    {q}
                  </button>
                ))}
                <button
                  onClick={insertStructuredPrompt}
                  className="text-xs px-2 py-1 rounded-md bg-slate-700 hover:bg-slate-600 text-white"
                >
                  Inserir prompt estruturado
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`${
                  m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-[#0B1220] text-gray-100'
                } max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              Gerando resposta...
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <form onSubmit={handleSubmit} className="p-4 border-t border-gray-800">
          <div className="flex items-center gap-2">
            <input
              className="flex-1 bg-[#0B1220] border border-gray-800 rounded-md px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              placeholder="Escreva sua pergunta (ex.: N3 por turno e prioridade no período)"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="px-3 py-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


