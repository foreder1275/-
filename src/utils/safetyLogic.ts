import { CONTRACT_OPTIONS, HAZARD_OPTIONS, SAFETY_DOCUMENTS } from '../data/documents';
import type {
  ChecklistProgress,
  ContractType,
  DocumentOwner,
  HazardType,
  MatchedDocument,
  OrderChecklist,
  SafetyDocument,
  StageId,
} from '../types/safety';

const HAZARD_LABEL_MAP: Record<HazardType, string> = HAZARD_OPTIONS.reduce(
  (acc, item) => {
    acc[item.id] = item.shortLabel;
    return acc;
  },
  {} as Record<HazardType, string>
);

const CONTRACT_LABEL_MAP: Record<ContractType, string> = CONTRACT_OPTIONS.reduce(
  (acc, item) => {
    acc[item.id] = item.shortLabel;
    return acc;
  },
  {} as Record<ContractType, string>
);

/**
 * Toggles a hazard option while enforcing mutual exclusivity with 'none'.
 * - Selecting 'none' clears all specific hazards and leaves ['none']; clicking 'none' again clears it to [].
 * - Selecting any specific hazard removes 'none' and toggles that hazard.
 * - Removing the last specific hazard returns [] (nothing selected).
 */
export function toggleHazardSelection(
  current: HazardType[],
  target: HazardType
): HazardType[] {
  if (target === 'none') {
    return current.length === 1 && current[0] === 'none' ? [] : ['none'];
  }

  const withoutNone = current.filter((h) => h !== 'none');
  const exists = withoutNone.includes(target);

  if (exists) {
    return withoutNone.filter((h) => h !== target);
  }

  return [...withoutNone, target];
}

/**
 * Filters and annotates required safety documents based on selected contract type
 * and active hazard types. Returns an empty array when no contract type is selected.
 */
export function filterRequiredDocuments(
  contractType: ContractType | null,
  hazards: HazardType[],
  allDocuments: SafetyDocument[] = SAFETY_DOCUMENTS
): MatchedDocument[] {
  if (!contractType) {
    return [];
  }

  const activeHazards = hazards.filter(
    (h): h is Exclude<HazardType, 'none'> => h !== 'none'
  );

  const matched: MatchedDocument[] = [];

  for (const doc of allDocuments) {
    const isMandatoryByContract = doc.mandatoryForContracts.includes(contractType);
    const isConditionalByContract = Boolean(
      doc.conditionalForContracts?.includes(contractType)
    );
    const matchedHazards = doc.requiredForHazards.filter((h) =>
      activeHazards.includes(h)
    );

    if (isMandatoryByContract) {
      matched.push({
        document: doc,
        level: 'mandatory',
        matchedReason: `${CONTRACT_LABEL_MAP[contractType]} 필수`,
      });
      continue;
    }

    if (matchedHazards.length > 0) {
      const hazardNames = matchedHazards.map((h) => HAZARD_LABEL_MAP[h]).join('·');
      matched.push({
        document: doc,
        level: 'conditional',
        matchedReason: `${hazardNames} 포함 시 필수`,
      });
      continue;
    }

    if (isConditionalByContract) {
      matched.push({
        document: doc,
        level: 'conditional',
        matchedReason: `${CONTRACT_LABEL_MAP[contractType]} 조건부`,
      });
    }
  }

  return matched;
}

/**
 * Computes overall and stage-by-stage completion progress.
 * Ignores checked IDs that are not part of the currently matched documents.
 */
export function calculateChecklistProgress(
  matchedDocs: MatchedDocument[],
  checkedDocIds: string[]
): ChecklistProgress {
  const checkedSet = new Set(checkedDocIds);

  const stageIds: StageId[] = ['pre_contract', 'pre_work', 'during_work'];
  const byStage = {} as ChecklistProgress['byStage'];

  let totalChecked = 0;

  for (const stageId of stageIds) {
    const stageDocs = matchedDocs.filter((m) => m.document.stage === stageId);
    const stageChecked = stageDocs.filter((m) =>
      checkedSet.has(m.document.id)
    ).length;
    totalChecked += stageChecked;

    byStage[stageId] = {
      stage: stageId,
      checked: stageChecked,
      total: stageDocs.length,
      percentage:
        stageDocs.length === 0
          ? 0
          : Math.round((stageChecked / stageDocs.length) * 100),
    };
  }

  const totalCount = matchedDocs.length;
  const percentage =
    totalCount === 0 ? 0 : Math.round((totalChecked / totalCount) * 100);

  return {
    checkedCount: totalChecked,
    totalCount,
    percentage,
    byStage,
  };
}

/**
 * Filters the full document catalog by search query, stage, and owner.
 */
export function searchAndFilterDocuments(
  documents: SafetyDocument[],
  options: {
    query: string;
    stage: StageId | 'all';
    owner: DocumentOwner | 'all';
  }
): SafetyDocument[] {
  const normalizedQuery = options.query.trim().toLowerCase();

  return documents.filter((doc) => {
    if (options.stage !== 'all' && doc.stage !== options.stage) {
      return false;
    }
    if (options.owner !== 'all' && doc.owner !== options.owner) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }

    const haystack = [
      doc.title,
      doc.shortTitle,
      doc.legalBasis,
      doc.legalSummary,
      doc.owner,
      doc.triggerNote,
      ...doc.keywords,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

/**
 * Creates a new tracked OrderChecklist record with clean validation.
 */
export function createOrderChecklist(params: {
  title: string;
  vendorName: string;
  department: string;
  contractType: ContractType;
  hazards: HazardType[];
  checkedDocIds: string[];
  memo?: string;
  nowIso?: string;
}): OrderChecklist {
  const cleanTitle = params.title.trim();
  if (!cleanTitle) {
    throw new Error('발주 건명을 입력해 주세요.');
  }

  const now = params.nowIso ?? new Date().toISOString();
  const normalizedHazards: HazardType[] =
    params.hazards.length === 0 ? ['none'] : [...params.hazards];

  // Keep only checked IDs that apply to the selected diagnosis
  const matchedIds = new Set(
    filterRequiredDocuments(params.contractType, normalizedHazards).map(
      (m) => m.document.id
    )
  );
  const validChecked = Array.from(
    new Set(params.checkedDocIds.filter((id) => matchedIds.has(id)))
  );

  return {
    id: `order-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTitle,
    vendorName: params.vendorName.trim() || '수급업체 미지정',
    department: params.department.trim() || '발주부서',
    contractType: params.contractType,
    hazards: normalizedHazards,
    checkedDocIds: validChecked,
    memo: (params.memo ?? '').trim(),
    createdAt: now,
    updatedAt: now,
  };
}

export function getContractLabel(contractType: ContractType): string {
  return CONTRACT_LABEL_MAP[contractType];
}

export function getHazardLabel(hazard: HazardType): string {
  return HAZARD_LABEL_MAP[hazard];
}
