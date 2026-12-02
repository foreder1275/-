import { INITIAL_SEED_CHECKLISTS } from '../data/faqAndContacts';
import type { ContractType, HazardType, OrderChecklist } from '../types/safety';

const STORAGE_KEYS = {
  CHECKLISTS: 'yeosu_expo_safety_checklists_v1',
  DRAFT_DIAGNOSIS: 'yeosu_expo_safety_draft_diagnosis_v1',
  SEED_ELEVATOR_MIGRATED: 'yeosu_expo_seed_elevator_v1',
} as const;

export interface DraftDiagnosisState {
  contractType: ContractType;
  workTitle: string;
  hazards: HazardType[];
  checkedDocIds: string[];
}

const DEFAULT_DRAFT: DraftDiagnosisState = {
  contractType: 'maintenance',
  workTitle: '',
  hazards: ['none'],
  checkedDocIds: [],
};

function normalizeCheckedDocIds(ids: string[]): string[] {
  return Array.from(
    new Set(
      ids.map((id) =>
        id === 'doc-safety-level-eval' ? 'doc-qualified-contractor' : id
      )
    )
  );
}

/**
 * Storage abstraction designed to work cleanly in browser LocalStorage now
 * and swap effortlessly to @capacitor/preferences when packaging for iOS/Android.
 */
export function loadSavedChecklists(): OrderChecklist[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.CHECKLISTS);
    if (!raw) {
      saveChecklists(INITIAL_SEED_CHECKLISTS);
      window.localStorage.setItem(STORAGE_KEYS.SEED_ELEVATOR_MIGRATED, '1');
      return INITIAL_SEED_CHECKLISTS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return INITIAL_SEED_CHECKLISTS;
    }
    let parsedList = (parsed as OrderChecklist[]).map((item) => ({
      ...item,
      checkedDocIds: Array.isArray(item.checkedDocIds)
        ? normalizeCheckedDocIds(item.checkedDocIds)
        : [],
    }));
    const legacySeedIds = new Set([
      'seed-bigo-maintenance',
      'seed-convention-cleaning',
    ]);
    const hasLegacySeeds = parsedList.some((item) => legacySeedIds.has(item.id));
    if (hasLegacySeeds) {
      const userCreated = parsedList.filter((item) => !legacySeedIds.has(item.id));
      parsedList = [...userCreated, ...INITIAL_SEED_CHECKLISTS];
      saveChecklists(parsedList);
      window.localStorage.setItem(STORAGE_KEYS.SEED_ELEVATOR_MIGRATED, '1');
      return parsedList;
    }
    const elevatorSeed = INITIAL_SEED_CHECKLISTS.find(
      (item) => item.id === 'seed-elevator-dongsung'
    );
    const hasElevatorFlag = window.localStorage.getItem(
      STORAGE_KEYS.SEED_ELEVATOR_MIGRATED
    );
    if (
      elevatorSeed &&
      !hasElevatorFlag &&
      !parsedList.some((item) => item.id === elevatorSeed.id)
    ) {
      const facilityIdx = parsedList.findIndex(
        (item) => item.id === 'seed-facility-heungan'
      );
      if (facilityIdx >= 0) {
        parsedList = [
          ...parsedList.slice(0, facilityIdx + 1),
          elevatorSeed,
          ...parsedList.slice(facilityIdx + 1),
        ];
      } else {
        parsedList = [...parsedList, elevatorSeed];
      }
      saveChecklists(parsedList);
      window.localStorage.setItem(STORAGE_KEYS.SEED_ELEVATOR_MIGRATED, '1');
    }
    return parsedList;
  } catch {
    return INITIAL_SEED_CHECKLISTS;
  }
}

export function saveChecklists(items: OrderChecklist[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.CHECKLISTS, JSON.stringify(items));
  } catch {
    // Gracefully ignore quota errors in restricted sandboxes
  }
}

const VALID_HAZARDS: HazardType[] = [
  'none',
  'hotwork',
  'electrical',
  'confined',
  'height',
  'diving',
];

export function loadDraftDiagnosis(): DraftDiagnosisState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.DRAFT_DIAGNOSIS);
    if (!raw) return DEFAULT_DRAFT;
    const parsed = JSON.parse(raw) as Partial<DraftDiagnosisState>;
    const validContracts: ContractType[] = ['service', 'maintenance', 'construction'];
    const contractType = validContracts.includes(parsed.contractType as ContractType)
      ? (parsed.contractType as ContractType)
      : DEFAULT_DRAFT.contractType;
    const sanitizedHazards = Array.isArray(parsed.hazards)
      ? (parsed.hazards.filter((h) =>
          VALID_HAZARDS.includes(h as HazardType)
        ) as HazardType[])
      : [];
    const hazards =
      sanitizedHazards.length > 0 ? sanitizedHazards : DEFAULT_DRAFT.hazards;
    const checkedDocIds = Array.isArray(parsed.checkedDocIds)
      ? normalizeCheckedDocIds(parsed.checkedDocIds as string[])
      : [];
    const workTitle =
      typeof parsed.workTitle === 'string' ? parsed.workTitle : '';
    return { contractType, workTitle, hazards, checkedDocIds };
  } catch {
    return DEFAULT_DRAFT;
  }
}

export function saveDraftDiagnosis(draft: DraftDiagnosisState): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.DRAFT_DIAGNOSIS,
      JSON.stringify(draft)
    );
  } catch {
    // Ignore storage failures
  }
}
