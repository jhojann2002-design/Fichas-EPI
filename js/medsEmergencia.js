// js/medsEmergencia.js — Catálogo curado y buscador de fármacos frecuentes en Emergencias (MSP / IESS Ecuador)

function normalizarTextoMed(texto = '') {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export const MEDICAMENTOS_EMERGENCIA = [
  // Analgésicos, antipiréticos y AINEs
  { med: 'PARACETAMOL 1G', via: 'IV', dosis: '1 G', pos: 'C/8H', dias: '1', cat: 'ANALGESICO' },
  { med: 'PARACETAMOL 500MG', via: 'VO', dosis: '500 MG', pos: 'C/8H', dias: '3', cat: 'ANALGESICO' },
  { med: 'KETOROLACO 30MG', via: 'IV', dosis: '30 MG', pos: 'C/8H', dias: '1', cat: 'AINE' },
  { med: 'KETOROLACO 60MG', via: 'IM', dosis: '60 MG', pos: 'STAT', dias: '1', cat: 'AINE' },
  { med: 'DICLOFENACO 75MG', via: 'IM', dosis: '75 MG', pos: 'C/12H', dias: '1', cat: 'AINE' },
  { med: 'IBUPROFENO 400MG', via: 'VO', dosis: '400 MG', pos: 'C/8H', dias: '3', cat: 'AINE' },
  { med: 'IBUPROFENO 600MG', via: 'VO', dosis: '600 MG', pos: 'C/8H', dias: '3', cat: 'AINE' },
  { med: 'TRAMADOL 50MG', via: 'IV', dosis: '50 MG', pos: 'C/8H', dias: '1', cat: 'ANALGESICO' },
  { med: 'TRAMADOL 100MG', via: 'IV', dosis: '100 MG', pos: 'C/8H', dias: '1', cat: 'ANALGESICO' },
  { med: 'METAMIZOL 1G', via: 'IV', dosis: '1 G', pos: 'C/8H', dias: '1', cat: 'ANALGESICO' },
  { med: 'MELOXICAM 15MG', via: 'VO', dosis: '15 MG', pos: 'C/24H', dias: '5', cat: 'AINE' },
  { med: 'NAPROXENO 500MG', via: 'VO', dosis: '500 MG', pos: 'C/12H', dias: '5', cat: 'AINE' },

  // Gastroprotectores, antieméticos y antiespasmódicos
  { med: 'OMEPRAZOL 40MG', via: 'IV', dosis: '40 MG', pos: 'C/24H', dias: '1', cat: 'GASTRO' },
  { med: 'OMEPRAZOL 20MG', via: 'VO', dosis: '20 MG', pos: 'C/24H', dias: '7', cat: 'GASTRO' },
  { med: 'PANTOPRAZOL 40MG', via: 'IV', dosis: '40 MG', pos: 'C/24H', dias: '1', cat: 'GASTRO' },
  { med: 'METOCLOPRAMIDA 10MG', via: 'IV', dosis: '10 MG', pos: 'C/8H', dias: '1', cat: 'ANTIEMETICO' },
  { med: 'ONDANSETRON 4MG', via: 'IV', dosis: '4 MG', pos: 'C/8H', dias: '1', cat: 'ANTIEMETICO' },
  { med: 'ONDANSETRON 8MG', via: 'IV', dosis: '8 MG', pos: 'STAT', dias: '1', cat: 'ANTIEMETICO' },
  { med: 'BUTILESCOPOLAMINA 20MG', via: 'IV', dosis: '20 MG', pos: 'C/8H', dias: '1', cat: 'ANTIESPASMODICO' },

  // Hidratación parenteral y electrolitos
  { med: 'LACTATO DE RINGER 1000ML', via: 'IV', dosis: '1000 ML', pos: 'STAT', dias: '1', cat: 'SOLUCION IV' },
  { med: 'CLORURO DE SODIO 0.9% 1000ML', via: 'IV', dosis: '1000 ML', pos: 'STAT', dias: '1', cat: 'SOLUCION IV' },
  { med: 'CLORURO DE SODIO 0.9% 100ML', via: 'IV', dosis: '100 ML', pos: 'STAT', dias: '1', cat: 'SOLUCION IV' },
  { med: 'DEXTROSA AL 5% EN AGUA 1000ML', via: 'IV', dosis: '1000 ML', pos: 'C/24H', dias: '1', cat: 'SOLUCION IV' },

  // Antibióticos
  { med: 'CEFTRIAXONA 1G', via: 'IV', dosis: '1 G', pos: 'C/12H', dias: '1', cat: 'ANTIBIOTICO' },
  { med: 'CEFAZOLINA 1G', via: 'IV', dosis: '1 G', pos: 'C/8H', dias: '1', cat: 'ANTIBIOTICO' },
  { med: 'CEFALEXINA 500MG', via: 'VO', dosis: '500 MG', pos: 'C/6H', dias: '7', cat: 'ANTIBIOTICO' },
  { med: 'AMOXICILINA + AC. CLAVULANICO 875/125MG', via: 'VO', dosis: '1 TAB', pos: 'C/12H', dias: '7', cat: 'ANTIBIOTICO' },
  { med: 'AMPICILINA + SULBACTAM 1.5G', via: 'IV', dosis: '1.5 G', pos: 'C/6H', dias: '1', cat: 'ANTIBIOTICO' },
  { med: 'CIPROFLOXACINO 400MG', via: 'IV', dosis: '400 MG', pos: 'C/12H', dias: '1', cat: 'ANTIBIOTICO' },
  { med: 'CIPROFLOXACINO 500MG', via: 'VO', dosis: '500 MG', pos: 'C/12H', dias: '5', cat: 'ANTIBIOTICO' },
  { med: 'AZITROMICINA 500MG', via: 'VO', dosis: '500 MG', pos: 'C/24H', dias: '3', cat: 'ANTIBIOTICO' },
  { med: 'CLINDAMICINA 600MG', via: 'IV', dosis: '600 MG', pos: 'C/8H', dias: '1', cat: 'ANTIBIOTICO' },
  { med: 'METRONIDAZOL 500MG', via: 'IV', dosis: '500 MG', pos: 'C/8H', dias: '1', cat: 'ANTIBIOTICO' },
  { med: 'NITROFURANTOINA 100MG', via: 'VO', dosis: '100 MG', pos: 'C/12H', dias: '5', cat: 'ANTIBIOTICO' },

  // Corticoides, respiratorio y antihistamínicos
  { med: 'HIDROCORTISONA 100MG', via: 'IV', dosis: '100 MG', pos: 'C/8H', dias: '1', cat: 'CORTICOIDE' },
  { med: 'DEXAMETASONA 4MG', via: 'IV', dosis: '4 MG', pos: 'STAT', dias: '1', cat: 'CORTICOIDE' },
  { med: 'DEXAMETASONA 8MG', via: 'IV', dosis: '8 MG', pos: 'STAT', dias: '1', cat: 'CORTICOIDE' },
  { med: 'METILPREDNISOLONA 40MG', via: 'IV', dosis: '40 MG', pos: 'STAT', dias: '1', cat: 'CORTICOIDE' },
  { med: 'SALBUTAMOL NEBULIZACION', via: 'INHAL', dosis: '2.5 MG', pos: 'C/4H', dias: '1', cat: 'RESPIRATORIO' },
  { med: 'BROMURO DE IPRATROPIO', via: 'INHAL', dosis: '2 PUFF', pos: 'C/6H', dias: '5', cat: 'RESPIRATORIO' },
  { med: 'LORATADINA 10MG', via: 'VO', dosis: '10 MG', pos: 'C/24H', dias: '5', cat: 'ANTIHISTAMINICO' },
  { med: 'CLORFENIRAMINA 10MG', via: 'IV', dosis: '10 MG', pos: 'STAT', dias: '1', cat: 'ANTIHISTAMINICO' },

  // Cardiovascular, hemostasia y otros de emergencia
  { med: 'LOSARTAN 50MG', via: 'VO', dosis: '50 MG', pos: 'C/24H', dias: '7', cat: 'CARDIOVASCULAR' },
  { med: 'AMLODIPINO 5MG', via: 'VO', dosis: '5 MG', pos: 'C/24H', dias: '7', cat: 'CARDIOVASCULAR' },
  { med: 'FUROSEMIDA 20MG', via: 'IV', dosis: '20 MG', pos: 'STAT', dias: '1', cat: 'DIURETICO' },
  { med: 'ACIDO TRANEXAMICO 1G', via: 'IV', dosis: '1 G', pos: 'STAT', dias: '1', cat: 'HEMOSTATICO' },
  { med: 'COMPLEJO B AMP 2ML', via: 'IM', dosis: '1 AMP', pos: 'C/24H', dias: '3', cat: 'VITAMINICO' },
  { med: 'TOXOIDE TETANICO 0.5ML', via: 'IM', dosis: '0.5 ML', pos: 'STAT', dias: '1', cat: 'INMUNIZACION' },
  { med: 'CLORHEXIDINA / CURACION', via: 'TOPICA', dosis: '1 AP', pos: 'C/24H', dias: '3', cat: 'TOPICO' }
];

/**
 * Busca fármacos frecuentes de emergencia por nombre, categoría o vía.
 */
export function buscarMedicamentosEmergencia(query = '', limite = 16) {
  const q = normalizarTextoMed(query);
  if (!q) return MEDICAMENTOS_EMERGENCIA.slice(0, limite);

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const item of MEDICAMENTOS_EMERGENCIA) {
    const medNorm = normalizarTextoMed(item.med);
    const catNorm = normalizarTextoMed(item.cat);
    const viaNorm = normalizarTextoMed(item.via);
    const haystack = `${medNorm} ${catNorm} ${viaNorm}`;
    if (!tokens.every(tk => haystack.includes(tk))) continue;
    let score = 1;
    if (medNorm.startsWith(q)) score += 100;
    else if (medNorm.includes(q)) score += 50;
    scored.push({ item, score });
  }
  scored.sort((a, b) => b.score - a.score || a.item.med.localeCompare(b.item.med));
  return scored.slice(0, limite).map(s => s.item);
}
