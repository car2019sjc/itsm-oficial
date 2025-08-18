// Função de debug para verificar dados salvos no localStorage
import { loadHistory, getSnapshot, getAllSnapshots } from './backlogHistoryStore';

export function debugBacklogStorage() {
  console.log('=== DEBUG BACKLOG STORAGE ===');
  
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  console.log('Data de hoje:', today);
  
  // Verificar snapshot de hoje
  const todaySnapshot = getSnapshot(today);
  console.log('Snapshot de hoje:', todaySnapshot);
  
  // Verificar todos os snapshots
  const allSnapshots = getAllSnapshots();
  console.log('Todos os snapshots:', allSnapshots);
  
  // Verificar dados brutos do localStorage
  const rawData = loadHistory();
  console.log('Dados brutos do localStorage:', rawData);
  
  // Verificar chave no localStorage
  const storageKey = 'itsm.backlogHistory.v1';
  const storageValue = localStorage.getItem(storageKey);
  console.log('Valor bruto do localStorage:', storageValue);
  
  return {
    today,
    todaySnapshot,
    allSnapshots,
    rawData,
    storageValue
  };
}

// Para usar no console do browser:
// import { debugBacklogStorage } from './src/utils/debugBacklogStorage';
// debugBacklogStorage();
