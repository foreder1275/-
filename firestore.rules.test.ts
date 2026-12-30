import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

const rulesContent = fs.readFileSync(RULES_PATH, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));

test('firestore.rules starts with rules_version 2 and global default-deny catch-all', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2';/);
  assert.match(
    rulesContent,
    /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;\s*\}/
  );
});

test('firestore.rules covers every collection declared in firebase-blueprint.json', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.includes('/users/{userId}'));
  assert.ok(paths.includes('/checklists/{checklistId}'));
  assert.ok(paths.includes('/safetyDocs/{docId}'));
  assert.match(rulesContent, /match \/users\/\{userId\}/);
  assert.match(rulesContent, /match \/checklists\/\{checklistId\}/);
  assert.match(rulesContent, /match \/safetyDocs\/\{docId\}/);
});

test('Dirty Dozen #1-#5: blocks self-admin, self-approval, email spoofing, and ghost fields', () => {
  // Email verification required for bootstrap admin and writes
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  // Normal user create locked to role == 'user' && status == 'pending'
  assert.match(rulesContent, /incoming\(\)\.role == 'user'\s*&& incoming\(\)\.status == 'pending'/);
  // Strict key allowlist (hasAll + hasOnly) in validation helpers
  assert.match(rulesContent, /function isValidUserProfile\(data\)[\s\S]*hasAll\([\s\S]*hasOnly\(/);
  assert.match(rulesContent, /function isValidChecklist\(data\)[\s\S]*hasAll\([\s\S]*hasOnly\(/);
  assert.match(rulesContent, /function isValidSafetyDoc\(data\)[\s\S]*hasAll\([\s\S]*hasOnly\(/);
  // Every allow update begins with validation helper
  assert.match(rulesContent, /allow update: if isSignedIn\(\)\s*&& isVerifiedEmail\(\)\s*&& isValidId\(userId\)\s*&& isValidUserProfile\(incoming\(\)\)/);
  assert.match(rulesContent, /allow update: if isSignedIn\(\)\s*&& isVerifiedEmail\(\)\s*&& isValidId\(checklistId\)\s*&& isValidChecklist\(incoming\(\)\)/);
  assert.match(rulesContent, /allow update: if isSignedIn\(\)\s*&& isVerifiedEmail\(\)\s*&& isValidId\(docId\)\s*&& isValidSafetyDoc\(incoming\(\)\)/);
});

test('Dirty Dozen #6-#12: enforces PII isolation, approval gate, strict timestamps, ID regex, and bootstrap admin protection', () => {
  // PII isolation on /users
  assert.match(rulesContent, /allow get: if isSignedIn\(\) && isValidId\(userId\) && \(\s*request\.auth\.uid == userId \|\| isAdmin\(\)/);
  assert.match(rulesContent, /allow list: if isAdmin\(\);/);
  // Approval gate + secure list query on /checklists and /safetyDocs
  assert.match(rulesContent, /match \/checklists\/\{checklistId\}[\s\S]*allow list: if isSignedIn\(\)\s*&& isApprovedUser\(\)\s*&& \(resource\.data\.ownerUid == request\.auth\.uid \|\| isAdmin\(\)\);/);
  assert.match(rulesContent, /match \/safetyDocs\/\{docId\}[\s\S]*allow list: if isSignedIn\(\)\s*&& isApprovedUser\(\)\s*&& \(resource\.data\.ownerUid == request\.auth\.uid \|\| isAdmin\(\)\);/);
  // Immutable docType on /safetyDocs update
  assert.match(rulesContent, /incoming\(\)\.docType == existing\(\)\.docType/);
  // Server timestamps enforced
  assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  // Path variable ID regex guard
  assert.match(rulesContent, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  // Bootstrap admin cannot be deleted or demoted
  assert.match(rulesContent, /existing\(\)\.email != 'foreder127@gmail\.com'/);
  // Blueprint maxLength constants synced into rules
  assert.ok(rulesContent.includes(`data.name.size() <= ${blueprint.entities.UserProfile.properties.name.maxLength}`));
  assert.ok(rulesContent.includes(`data.title.size() <= ${blueprint.entities.OrderChecklistDoc.properties.title.maxLength}`));
  assert.ok(rulesContent.includes(`data.memo.size() <= ${blueprint.entities.OrderChecklistDoc.properties.memo.maxLength}`));
  assert.ok(rulesContent.includes(`data.summaryText.size() <= ${blueprint.entities.SafetyDocRecord.properties.summaryText.maxLength}`));
  assert.ok(rulesContent.includes(`data.overallNote.size() <= ${blueprint.entities.SafetyDocRecord.properties.overallNote.maxLength}`));
  assert.ok(rulesContent.includes(`data.department.size() <= ${blueprint.entities.SafetyDocRecord.properties.department.maxLength}`));
  assert.ok(rulesContent.includes(`data.assessorName.size() <= ${blueprint.entities.SafetyDocRecord.properties.assessorName.maxLength}`));
  assert.ok(rulesContent.includes(`data.inspectionTarget.size() <= ${blueprint.entities.SafetyDocRecord.properties.inspectionTarget.maxLength}`));
  assert.ok(blueprint.entities.SafetyDocRecord.properties.docType.enum.includes('ptw_permit'));
  assert.match(rulesContent, /'ptw_permit'/);
  assert.match(rulesContent, /data\.tbmEducationItems is list && data\.tbmEducationItems\.size\(\) <= 20/);
  assert.match(rulesContent, /data\.ptwData is map && data\.ptwData\.size\(\) <= 60/);
});
