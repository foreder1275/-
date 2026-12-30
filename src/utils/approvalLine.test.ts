import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPROVAL_LINE_OPTIONS,
  DEFAULT_APPROVAL_LINE,
  getApprovalLineLabel,
  getApprovalLineSlots,
  normalizeApprovalLine,
} from './approvalLine';

test('APPROVAL_LINE_OPTIONS provides both 3-step and 2-step approval lines', () => {
  assert.equal(APPROVAL_LINE_OPTIONS.length, 2);
  assert.deepEqual(APPROVAL_LINE_OPTIONS[0].slots, ['작성', '검토', '승인']);
  assert.deepEqual(APPROVAL_LINE_OPTIONS[1].slots, ['작성', '승인']);
});

test('getApprovalLineSlots returns exact slots and defaults to three_step', () => {
  assert.deepEqual(getApprovalLineSlots('three_step'), ['작성', '검토', '승인']);
  assert.deepEqual(getApprovalLineSlots('two_step'), ['작성', '승인']);
  assert.deepEqual(getApprovalLineSlots(undefined), ['작성', '검토', '승인']);
});

test('normalizeApprovalLine and getApprovalLineLabel handle valid and fallback values', () => {
  assert.equal(normalizeApprovalLine('two_step'), 'two_step');
  assert.equal(normalizeApprovalLine('three_step'), 'three_step');
  assert.equal(normalizeApprovalLine('invalid'), DEFAULT_APPROVAL_LINE);
  assert.equal(getApprovalLineLabel('three_step'), '작성 · 검토 · 승인');
  assert.equal(getApprovalLineLabel('two_step'), '작성 · 승인');
});
