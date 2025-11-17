import { Incident } from '../types/incident';

export interface TopIncidentsAIAnalysisResult {
  causaRaiz: string;
  metodologiaUtilizada: string;
  recomendacoes: string[];
  impacto: string;
  nivelConfianca: number;
  impactosDetalhados?: {
    categoria: string;
    subcategoria: string;
    quantidade: number;
    descricao?: string;
  }[];
}

export async function analyzeTopIncidentsByStringAssociado(
  incidents: Incident[],
  categoria: string,
  subcategoria?: string,
  stringAssociado?: string
): Promise<TopIncidentsAIAnalysisResult> {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
  if (!apiKey) throw new Error('API Key da OpenAI não configurada');

  // Montar o prompt com os dados filtrados
  const filtered = incidents.filter(inc => {
    let matches = inc.Category?.trim() === categoria;
    if (subcategoria) {
      matches = matches && (inc.Subcategory?.trim() === subcategoria || inc.ResolutionSubcategory?.trim() === subcategoria);
    }
    if (stringAssociado) {
      matches = matches && inc.StringAssociado?.trim() === stringAssociado;
    }
    return matches;
  });

  // Ordenar por recorrência (quantidade de chamados por descrição ou shortDescription)
  const countMap: Record<string, { count: number; inc: Incident }> = {};
  filtered.forEach(inc => {
    const key = inc.ShortDescription?.trim() || 'Sem descrição';
    if (!countMap[key]) countMap[key] = { count: 0, inc };
    countMap[key].count++;
  });
  // Ordenar por maior recorrência
  const sortedByRecurrence = Object.values(countMap)
    .sort((a, b) => b.count - a.count)
    .slice(0, 50)
    .map(obj => obj.inc);

  const incidentesStr = sortedByRecurrence.map(inc =>
    `Número: ${inc.Number}, Prioridade: ${inc.Priority}, Estado: ${inc.State}, Aberto em: ${inc.Opened}, Fechado em: ${inc.Closed || '-'}, Descrição: ${inc.ShortDescription}`
  ).join('\n');

  const prompt = `Você é um analista sênior de Operações de TI especializado em investigação de causa raiz utilizando dados do ServiceNow.
Receberá abaixo o extrato dos incidentes filtrados por contexto (Categoria/Subcategoria/${stringAssociado ? 'String Associada' : 'String'}). Cada registro inclui, no mínimo:
• ShortDescription (texto livre descrevendo o incidente)
• Priority, State, Category, Subcategory
• StringAssociado e FuncaoAssociada (quando existentes)

OBJETIVO PRINCIPAL:
Gerar uma análise de causa raiz específica para cada padrão textual recorrente encontrado no campo ShortDescription, relacionando-o à String Associada analisada. Sua resposta será usada por times de operação para corrigir o problema na origem, portanto evite textos genéricos e entregue insights acionáveis.

COMO ANALISAR (não repetir na resposta):
1. Normalize ShortDescription (minúsculas, remoção de stopwords) e agrupe mensagens semanticamente semelhantes usando clusters baseados em similaridade.
2. Para cada cluster relevante (mínimo 3 ocorrências), identifique:
   • Sintoma descrito pelos usuários
   • Suspeita técnica (sistema, componente, versão, mudança recente)
   • Indicadores de causa (palavras-chave repetidas, horários, locais, Caller, prioridade).
3. Cruze padrões com Priority/State para entender severidade e estágio do atendimento.
4. Valide aderência ao contexto: se stringAssociado estiver informado, todas as hipóteses devem citar explicitamente como o padrão se relaciona com essa string.

FORMATO DA RESPOSTA (obrigatório). USE EXATAMENTE estes títulos de seção, na mesma ordem:

**Sumário Executivo**
- 2 ou 3 frases destacando a dor principal e o percentual aproximado de incidentes cobertos pela análise.

**Metodologia**
- Descreva rapidamente como os clusters de ShortDescription foram formados e quais sinais foram considerados (palavras-chave, horário, Caller, etc.).
- Execute uma RCA completa assumindo um ambiente fabril crítico com thin clients, BOSS, prensas, coletores, impressoras Zebra, notebooks corporativos e dispositivos de chão de fábrica.
- Classifique os incidentes nas macro categorias: Hardware; Software/OS Windows; Rede/Conectividade/VPN; Aplicações industriais (BOSS, ordens de produção, TE, TB, Mono, Big Cutter etc.); Impressoras Zebra/etiquetas; Erro humano/Senhas/Bitlocker; Infraestrutura local (energia, TV corporativa, TOTEM, CFTV); Processos/Governança; Eventos externos (queda de energia, atualização automática).
- Explique que utilizou métodos formais (5 Porquês, Diagrama de Ishikawa considerando Pessoas/Processos/Tecnologia/Hardware/Software/Ambiente/Infraestrutura/Políticas) e análise de Pareto 80/20.

**Resultados**
- Comece esta seção com a subseção "Classificação dos Incidentes — 80/20 (Pareto)" apresentando uma tabela em Markdown com colunas: Categoria, % estimado, Causa aparente.
- Utilize as macro categorias do ambiente fabril e preencha a coluna % estimado com valores numéricos inteiros de 1 a 100, de forma que a soma das linhas principais fique próxima de 100%. Baseie essa estimativa na proporção observada nos incidentes fornecidos. Em "Causa aparente" descreva, de forma objetiva, o motivo provável (ex.: "Equipamentos antigos expostos a poeira e vibração").
- Siga este EXEMPLO APENAS COMO FORMATO (os valores e textos devem ser recalculados com base nos dados fornecidos):
  | Categoria                            | % estimado | Causa aparente                                                      |
  |--------------------------------------|-----------|---------------------------------------------------------------------|
  | Hardware (thin client/notebook etc.) | 37%       | Equipamentos antigos expostos a poeira, vibração e calor excessivo  |
  | Lentidão / Desempenho                | 22%       | Máquinas desatualizadas, disco quase cheio, imagens não padronizadas |
  | Aplicações Industriais (BOSS etc.)   | 16%       | Falhas de comunicação com servidor e instabilidade de rede          |
  | Rede / Conectividade                 | 15%       | Pontos de rede instáveis e APs sobrecarregados                      |
  | Impressoras Zebra / etiquetas        | 10%       | Falta de manutenção preventiva e drivers desatualizados             |
- Em seguida, detalhe os principais padrões recorrentes (lentidão, equipamentos sem ligar, thin clients travando, BOSS não abrindo, falhas de etiqueta, impressoras Zebra offline, máquinas sem rede, falhas pós-quedas de energia, disco cheio, Windows corrompido etc.), relacionando-os com as categorias acima.

**Causa-Raiz**
- Liste, em parágrafos ou lista, as causas raiz prováveis por categoria (ex.: hardware defasado, falta de governança de Windows, rede instável na planta, thin clients mal configurados, processos manuais, impressoras sem manutenção preventiva, ausência de golden image, gestão reativa, ausência de monitoramento, política frágil de backup/Bitlocker, baixa maturidade do N1).
- Seja específico e conecte cada causa raiz aos padrões observados em ShortDescription e às categorias do Pareto 80/20.

**Recomendações**
- Traga uma lista numerada de ações curtas e específicas (ex.: "Revisar script X do pacote Y na versão Z antes do change ABC", "Implantar monitoramento proativo em thin clients da área X", etc.).

**Impactos Detalhados**
- Forneça um array JSON seguindo o formato:
[
  {
    "categoria": "<Categoria ou função afetada>",
    "subcategoria": "<Subcategoria ou macro sintoma>",
    "quantidade": <número>,
    "descricao": "<impacto mensurável ou consequência ao negócio>"
  }
]

Contexto Atual:
Categoria: ${categoria}${subcategoria ? ` | Subcategoria: ${subcategoria}` : ''}${stringAssociado ? ` | String Associada: ${stringAssociado}` : ''}.

Incidentes (ShortDescriptions e metadados relevantes):
${incidentesStr}

IMPORTANTE: Não retorne mensagens genéricas, não repita as instruções internas e não invente dados inexistentes. Use apenas o que estiver evidenciado nos ShortDescriptions e nos metadados fornecidos.`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'system', content: 'Você é um especialista em ITSM e análise de incidentes.' },
        { role: 'user', content: prompt }
      ],
      max_tokens: 800,
      temperature: 0.2
    })
  });

  if (!response.ok) {
    throw new Error('Erro ao consultar a OpenAI: ' + response.statusText);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || '';
  console.log('Resposta bruta da IA:', content);

  // Extrair as seções do texto da IA usando delimitador correto
  const sections = content.split(/\n\*\*/);
  const sumarioExecutivo = sections.find((s: string) => s.startsWith('Sumário Executivo'))?.replace(/^Sumário Executivo:?\s*/i, '').trim() || '';
  const metodologia = sections.find((s: string) => s.startsWith('Metodologia'))?.replace(/^Metodologia:?\s*/i, '').trim() || '';
  const resultados = sections.find((s: string) => s.startsWith('Resultados'))?.replace(/^Resultados:?\s*/i, '').trim() || '';
  const causaRaiz = sections.find((s: string) => s.startsWith('Causa-Raiz') || s.startsWith('Causa Raiz'))?.replace(/^Causa[- ]?Raiz:?\s*/i, '').trim() || '';
  const recomendacoesRaw = sections.find((s: string) => s.startsWith('Recomendações'))?.replace(/^Recomendações:?\s*/i, '').trim() || '';
  const impactosDetalhadosRaw = sections.find((s: string) => s.startsWith('Impactos Detalhados'))?.replace(/^Impactos Detalhados:?\s*/i, '').trim() || '';
  
  // Log detalhado das seções extraídas
  console.log('Seções extraídas:', JSON.stringify({
    sumarioExecutivo,
    metodologia,
    resultados,
    causaRaiz,
    recomendacoesRaw,
    impactosDetalhadosRaw
  }, null, 2));

  // Processar recomendações
  const recomendacoes = recomendacoesRaw
    .split(/\n|\r/)
    .map((r: string) => r.replace(/^[-•\d.]+\s*/, '').trim())
    .filter(Boolean);

  // Processar impactos detalhados
  let impactosDetalhados;
  try {
    impactosDetalhados = JSON.parse(impactosDetalhadosRaw);
  } catch (e) {
    console.error('Erro ao processar impactos detalhados:', e);
    impactosDetalhados = [];
  }

  // Mapear as seções para os campos do retorno
  const result = {
    causaRaiz: causaRaiz || sumarioExecutivo, // Usar sumário se causa raiz estiver vazio
    metodologiaUtilizada: metodologia, // Metodologia como metodologia utilizada
    recomendacoes,
    impacto: resultados, // Resultados como impacto
    nivelConfianca: 90, // Nível de confiança padrão
    impactosDetalhados // Adicionar impactos detalhados ao resultado
  };

  // Log do resultado final
  console.log('Resultado processado:', JSON.stringify(result, null, 2));

  return result;
} 