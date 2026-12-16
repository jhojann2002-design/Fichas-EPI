// js/medsEmergencia.js — Catálogo ampliado de fármacos frecuentes en Emergencias (MSP / IESS Ecuador)
// Sugerencias de nombre genérico limpio (sin vía, dosis, posología ni días automáticos).

function normalizarTextoMed(texto = '') {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export const MEDICAMENTOS_EMERGENCIA = [
  // Analgésicos, antipiréticos, opioides y AINEs
  { med: 'PARACETAMOL', cat: 'ANALGESICO / ANTIPIRETICO' },
  { med: 'KETOROLACO', cat: 'AINE / ANALGESICO' },
  { med: 'DICLOFENACO', cat: 'AINE' },
  { med: 'IBUPROFENO', cat: 'AINE' },
  { med: 'NAPROXENO', cat: 'AINE' },
  { med: 'MELOXICAM', cat: 'AINE' },
  { med: 'KETOPROFENO', cat: 'AINE' },
  { med: 'DEXKETOPROFENO', cat: 'AINE' },
  { med: 'ETORICOXIB', cat: 'AINE' },
  { med: 'CELECOXIB', cat: 'AINE' },
  { med: 'TRAMADOL', cat: 'ANALGESICO OPIOIDE' },
  { med: 'MORFINA', cat: 'ANALGESICO OPIOIDE' },
  { med: 'FENTANILO', cat: 'ANALGESICO OPIOIDE' },
  { med: 'BUPRENORFINA', cat: 'ANALGESICO OPIOIDE' },
  { med: 'METAMIZOL', cat: 'ANALGESICO / ANTIPIRETICO' },
  { med: 'ACIDO ACETILSALICILICO', cat: 'ANTIAGREGANTE / ANALGESICO' },
  { med: 'GABAPENTINA', cat: 'NEUROMODULADOR' },
  { med: 'PREGABALINA', cat: 'NEUROMODULADOR' },
  { med: 'ORFENADRINA', cat: 'RELAJANTE MUSCULAR' },
  { med: 'CICLOBENZAPRINA', cat: 'RELAJANTE MUSCULAR' },
  { med: 'TIOCOLCHICOSIDO', cat: 'RELAJANTE MUSCULAR' },

  // Gastrointestinal, antieméticos y antiespasmódicos
  { med: 'OMEPRAZOL', cat: 'GASTROPROTECTOR' },
  { med: 'PANTOPRAZOL', cat: 'GASTROPROTECTOR' },
  { med: 'ESOMEPRAZOL', cat: 'GASTROPROTECTOR' },
  { med: 'SUCRALFATO', cat: 'PROTECTOR MUCOSO' },
  { med: 'METOCLOPRAMIDA', cat: 'ANTIEMETICO' },
  { med: 'ONDANSETRON', cat: 'ANTIEMETICO' },
  { med: 'DIMENHIDRINATO', cat: 'ANTIEMETICO / ANTIVERTIGINOSO' },
  { med: 'BETAHISTINA', cat: 'ANTIVERTIGINOSO' },
  { med: 'BUTILESCOPOLAMINA', cat: 'ANTIESPASMODICO' },
  { med: 'PARGEVERINA', cat: 'ANTIESPASMODICO' },
  { med: 'TRIMEBUTINA', cat: 'ANTIESPASMODICO' },
  { med: 'LOPERAMIDA', cat: 'ANTIDIARREICO' },
  { med: 'RACECADOTRILO', cat: 'ANTIDIARREICO' },
  { med: 'LACTULOSA', cat: 'LAXANTE' },
  { med: 'POLIETILENGLICOL', cat: 'LAXANTE OSMOTICO' },
  { med: 'SALES DE REHIDRATACION ORAL', cat: 'HIDRATACION ORAL' },
  { med: 'HIDROXIDO DE ALUMINIO + MAGNESIO', cat: 'ANTIACIDO' },
  { med: 'SIMETICONA', cat: 'ANTIFLATULENTO' },

  // Antibióticos, antivirales, antifúngicos y antiparasitarios
  { med: 'CEFTRIAXONA', cat: 'ANTIBIOTICO' },
  { med: 'CEFAZOLINA', cat: 'ANTIBIOTICO IV', viaFija: 'IV' },
  { med: 'CEFALEXINA', cat: 'ANTIBIOTICO' },
  { med: 'CEFUROXIMA', cat: 'ANTIBIOTICO' },
  { med: 'CEFEPIME', cat: 'ANTIBIOTICO IV', viaFija: 'IV' },
  { med: 'CEFTAZIDIMA', cat: 'ANTIBIOTICO IV', viaFija: 'IV' },
  { med: 'AMOXICILINA', cat: 'ANTIBIOTICO' },
  { med: 'AMOXICILINA + ACIDO CLAVULANICO', cat: 'ANTIBIOTICO' },
  { med: 'AMPICILINA', cat: 'ANTIBIOTICO' },
  { med: 'AMPICILINA + SULBACTAM', cat: 'ANTIBIOTICO IV', viaFija: 'IV' },
  { med: 'PIPERACILINA + TAZOBACTAM', cat: 'ANTIBIOTICO IV', viaFija: 'IV' },
  { med: 'PENICILINA G BENZATINICA', cat: 'ANTIBIOTICO' },
  { med: 'PENICILINA G CRISTALINA', cat: 'ANTIBIOTICO IV', viaFija: 'IV' },
  { med: 'OXACILINA', cat: 'ANTIBIOTICO IV', viaFija: 'IV' },
  { med: 'DICLOXACILINA', cat: 'ANTIBIOTICO' },
  { med: 'CIPROFLOXACINO', cat: 'ANTIBIOTICO' },
  { med: 'LEVOFLOXACINO', cat: 'ANTIBIOTICO' },
  { med: 'AZITROMICINA', cat: 'ANTIBIOTICO' },
  { med: 'CLARITROMICINA', cat: 'ANTIBIOTICO' },
  { med: 'CLINDAMICINA', cat: 'ANTIBIOTICO' },
  { med: 'METRONIDAZOL', cat: 'ANTIBIOTICO / ANTIPARASITARIO' },
  { med: 'NITROFURANTOINA', cat: 'ANTIBIOTICO URINARIO' },
  { med: 'FOSFOMICINA', cat: 'ANTIBIOTICO URINARIO' },
  { med: 'SULFAMETOXAZOL + TRIMETOPRIMA', cat: 'ANTIBIOTICO' },
  { med: 'GENTAMICINA', cat: 'ANTIBIOTICO' },
  { med: 'AMIKACINA', cat: 'ANTIBIOTICO' },
  { med: 'VANCOMICINA', cat: 'ANTIBIOTICO IV', viaFija: 'IV' },
  { med: 'MEROPENEM', cat: 'ANTIBIOTICO IV', viaFija: 'IV' },
  { med: 'IMIPENEM + CILASTATINA', cat: 'ANTIBIOTICO IV', viaFija: 'IV' },
  { med: 'DOXICICLINA', cat: 'ANTIBIOTICO' },
  { med: 'ACICLOVIR', cat: 'ANTIVIRAL' },
  { med: 'VALACICLOVIR', cat: 'ANTIVIRAL' },
  { med: 'OSELTAMIVIR', cat: 'ANTIVIRAL' },
  { med: 'FLUCONAZOL', cat: 'ANTIFUNGICO' },
  { med: 'CLOTRIMAZOL', cat: 'ANTIFUNGICO TOPICO' },
  { med: 'NISTATINA', cat: 'ANTIFUNGICO' },
  { med: 'ALBENDAZOL', cat: 'ANTIPARASITARIO' },
  { med: 'NITAZOXANIDA', cat: 'ANTIPARASITARIO' },
  { med: 'IVERMECTINA', cat: 'ANTIPARASITARIO' },

  // Soluciones intravenosas y electrolitos
  { med: 'CLORURO DE SODIO 0.9%', cat: 'SOLUCION IV', viaFija: 'IV' },
  { med: 'LACTATO DE RINGER', cat: 'SOLUCION IV', viaFija: 'IV' },
  { med: 'DEXTROSA AL 5% EN AGUA', cat: 'SOLUCION IV', viaFija: 'IV' },
  { med: 'DEXTROSA AL 10% EN AGUA', cat: 'SOLUCION IV', viaFija: 'IV' },
  { med: 'DEXTROSA AL 5% EN SOLUCION SALINA', cat: 'SOLUCION IV', viaFija: 'IV' },
  { med: 'SOLUCION HIPERTONICA 3%', cat: 'SOLUCION IV', viaFija: 'IV' },
  { med: 'CLORURO DE POTASIO', cat: 'ELECTROLITO IV', viaFija: 'IV' },
  { med: 'GLUCONATO DE CALCIO', cat: 'ELECTROLITO IV', viaFija: 'IV' },
  { med: 'SULFATO DE MAGNESIO', cat: 'ELECTROLITO / ANTICONVULSIVO', viaFija: 'IV' },
  { med: 'BICARBONATO DE SODIO', cat: 'ELECTROLITO IV', viaFija: 'IV' },

  // Respiratorio, corticoides y antihistamínicos
  { med: 'HIDROCORTISONA', cat: 'CORTICOIDE' },
  { med: 'DEXAMETASONA', cat: 'CORTICOIDE' },
  { med: 'METILPREDNISOLONA', cat: 'CORTICOIDE' },
  { med: 'PREDNISONA', cat: 'CORTICOIDE' },
  { med: 'PREDNISOLONA', cat: 'CORTICOIDE' },
  { med: 'BETAMETASONA', cat: 'CORTICOIDE' },
  { med: 'SALBUTAMOL', cat: 'BRONCODILATADOR' },
  { med: 'BROMURO DE IPRATROPIO', cat: 'BRONCODILATADOR' },
  { med: 'SALBUTAMOL + BROMURO DE IPRATROPIO', cat: 'BRONCODILATADOR' },
  { med: 'BUDESONIDA', cat: 'CORTICOIDE INHALADO' },
  { med: 'FLUTICASONA', cat: 'CORTICOIDE INHALADO' },
  { med: 'LORATADINA', cat: 'ANTIHISTAMINICO' },
  { med: 'CETIRIZINA', cat: 'ANTIHISTAMINICO' },
  { med: 'DESLORATADINA', cat: 'ANTIHISTAMINICO' },
  { med: 'CLORFENIRAMINA', cat: 'ANTIHISTAMINICO' },
  { med: 'DIFENHIDRAMINA', cat: 'ANTIHISTAMINICO' },
  { med: 'ACETILCISTEINA', cat: 'MUCOLITICO / ANTIDOTO' },
  { med: 'AMBROXOL', cat: 'MUCOLITICO' },

  // Cardiovascular, diuréticos, anticoagulación y hemostasia
  { med: 'LOSARTAN', cat: 'ANTIHIPERTENSIVO' },
  { med: 'ENALAPRIL', cat: 'ANTIHIPERTENSIVO' },
  { med: 'AMLODIPINO', cat: 'ANTIHIPERTENSIVO' },
  { med: 'NIFEDIPINO', cat: 'ANTIHIPERTENSIVO / TOCOLITICO' },
  { med: 'CARVEDILOL', cat: 'BETABLOQUEANTE' },
  { med: 'BISOPROLOL', cat: 'BETABLOQUEANTE' },
  { med: 'ATENOLOL', cat: 'BETABLOQUEANTE' },
  { med: 'PROPRANOLOL', cat: 'BETABLOQUEANTE' },
  { med: 'HIDRALAZINA', cat: 'VASODILATADOR' },
  { med: 'LABETALOL', cat: 'ANTIHIPERTENSIVO IV', viaFija: 'IV' },
  { med: 'NITROGLICERINA', cat: 'VASODILATADOR CORONARIO IV', viaFija: 'IV' },
  { med: 'ISOSORBIDA DINITRATO', cat: 'VASODILATADOR CORONARIO' },
  { med: 'FUROSEMIDA', cat: 'DIURETICO' },
  { med: 'ESPIRONOLACTONA', cat: 'DIURETICO' },
  { med: 'HIDROCLOROTIAZIDA', cat: 'DIURETICO' },
  { med: 'AMIODARONA', cat: 'ANTIARRITMICO IV', viaFija: 'IV' },
  { med: 'ADENOSINA', cat: 'ANTIARRITMICO IV', viaFija: 'IV' },
  { med: 'ATROPINA', cat: 'ANTICOLINERGICO' },
  { med: 'EPINEFRINA', cat: 'VASOPRESOR / ANAFILAXIA' },
  { med: 'NOREPINEFRINA', cat: 'VASOPRESOR IV', viaFija: 'IV' },
  { med: 'DOPAMINA', cat: 'VASOPRESOR IV', viaFija: 'IV' },
  { med: 'ENOXAPARINA', cat: 'ANTICOAGULANTE' },
  { med: 'HEPARINA SODICA', cat: 'ANTICOAGULANTE' },
  { med: 'WARFARINA', cat: 'ANTICOAGULANTE' },
  { med: 'CLOPIDOGREL', cat: 'ANTIAGREGANTE' },
  { med: 'ATORVASTATINA', cat: 'HIPOLIPEMIANTE' },
  { med: 'ACIDO TRANEXAMICO', cat: 'HEMOSTATICO' },
  { med: 'FITOMENADIONA', cat: 'VITAMINA K / HEMOSTASIA' },

  // Metabólico, neuro, sedoanalgesia, obstetricia, antídotos y tópicos
  { med: 'INSULINA CRISTALINA', cat: 'HIPOGLUCEMIANTE' },
  { med: 'INSULINA NPH', cat: 'HIPOGLUCEMIANTE' },
  { med: 'METFORMINA', cat: 'ANTIDIABETICO' },
  { med: 'DIAZEPAM', cat: 'BENZODIAZEPINA' },
  { med: 'MIDAZOLAM', cat: 'SEDACION / ANTICONVULSIVO' },
  { med: 'LORAZEPAM', cat: 'BENZODIAZEPINA' },
  { med: 'HALOPERIDOL', cat: 'ANTIPSICOTICO' },
  { med: 'FENITOINA', cat: 'ANTICONVULSIVO' },
  { med: 'ACIDO VALPROICO', cat: 'ANTICONVULSIVO' },
  { med: 'LEVETIRACETAM', cat: 'ANTICONVULSIVO' },
  { med: 'CARBAMAZEPINA', cat: 'ANTICONVULSIVO' },
  { med: 'OXITOCINA', cat: 'UTEROTONICO' },
  { med: 'ERGOMETRINA', cat: 'UTEROTONICO' },
  { med: 'MISOPROSTOL', cat: 'PROSTAGLANDINA / OBSTETRICIA' },
  { med: 'PROPOFOL', cat: 'ANESTESICO / SEDACION IV', viaFija: 'IV' },
  { med: 'LIDOCAINA', cat: 'ANESTESICO LOCAL' },
  { med: 'LIDOCAINA CON EPINEFRINA', cat: 'ANESTESICO LOCAL' },
  { med: 'NALOXONA', cat: 'ANTIDOTO OPIOIDES' },
  { med: 'FLUMAZENIL', cat: 'ANTIDOTO BENZODIAZEPINAS IV', viaFija: 'IV' },
  { med: 'CARBON ACTIVADO', cat: 'DESCONTAMINACION' },
  { med: 'COMPLEJO B', cat: 'VITAMINICO' },
  { med: 'TIAMINA', cat: 'VITAMINA B1' },
  { med: 'TOXOIDE TETANICO', cat: 'INMUNIZACION' },
  { med: 'INMUNOGLOBULINA ANTITETANICA', cat: 'INMUNIZACION' },
  { med: 'SUERO ANTIOFIDICO', cat: 'ANTIDOTO IV', viaFija: 'IV' },
  { med: 'CLORHEXIDINA', cat: 'ANTISEPTICO' },
  { med: 'SULFADIAZINA DE PLATA', cat: 'QUEMADURAS / TOPICO' },
  { med: 'MUPIROCINA', cat: 'ANTIBIOTICO TOPICO' },
  { med: 'ACIDO FUSIDICO', cat: 'ANTIBIOTICO TOPICO' },
  { med: 'CIPROFLOXACINO OFTALMICO', cat: 'OFTALMICO' },
  { med: 'TOBRAMICINA OFTALMICA', cat: 'OFTALMICO' }
];

export const VIAS_TRATAMIENTO_GENERAL = [
  'IV', 'VO', 'IM', 'SC', 'SL', 'INHAL', 'TOPICA', 'OFTALMICA', 'OTICA', 'RECTAL', 'NEBULIZACION'
];

export const POSOLOGIAS_TRATAMIENTO_GENERAL = [
  'STAT', 'PRN', 'QD', 'BID', 'TID', 'QID', 'C/4H', 'C/6H', 'C/8H', 'C/12H', 'C/24H', 'C/48H', 'DOSIS UNICA'
];

/**
 * Busca fármacos frecuentes de emergencia por nombre genérico o categoría.
 */
export function buscarMedicamentosEmergencia(query = '', limite = 18) {
  const q = normalizarTextoMed(query);
  if (!q) return MEDICAMENTOS_EMERGENCIA.slice(0, limite);

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const item of MEDICAMENTOS_EMERGENCIA) {
    const medNorm = normalizarTextoMed(item.med);
    const catNorm = normalizarTextoMed(item.cat);
    const haystack = `${medNorm} ${catNorm}`;
    if (!tokens.every(tk => haystack.includes(tk))) continue;
    let score = 1;
    if (medNorm.startsWith(q)) score += 100;
    else if (medNorm.includes(q)) score += 50;
    scored.push({ item, score });
  }
  scored.sort((a, b) => b.score - a.score || a.item.med.localeCompare(b.item.med));
  return scored.slice(0, limite).map(s => s.item);
}
