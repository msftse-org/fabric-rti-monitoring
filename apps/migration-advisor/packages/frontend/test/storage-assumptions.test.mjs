import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAutomatic, validateAutomaticScenario } from '../src/automaticTarget.ts';
import { defaultScenario } from '../src/model.ts';
import { initialPlan } from '../src/catalog.ts';
import { exportDocument, restoreDocument } from '../src/persistence.ts';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

test('hot cache is a subset of compressed total storage, including browser volume, and adds no charge', () => {
  const scenario = { ...defaultScenario(), rum: true, rumMonthlyGB: '30' };
  assert.equal(scenario.fabricHotDays, '7');
  assert.equal(scenario.fabricCompressionRatio, '7');
  const result = calculateAutomatic(scenario);
  close(result.automatic.retainedGB, 14 * 15 / 7);
  close(result.automatic.hotGB, 14);
  const storage = result.target.lines.filter(line => ['storage', 'rum-storage'].includes(line.id));
  close(storage.reduce((sum, line) => sum + line.quantity, 0), result.automatic.retainedGB);
  const fullHot = calculateAutomatic({ ...scenario, fabricHotDays: '15' });
  close(fullHot.automatic.hotGB, fullHot.automatic.retainedGB);
  const noHot = calculateAutomatic({ ...scenario, fabricHotDays: '0' });
  assert.equal(noHot.automatic.hotGB, 0);
  assert.deepEqual(noHot.target, result.target);
  assert.deepEqual(fullHot.target, result.target);
});

test('compression changes recurring and finite one-time storage, not original volume or compute', () => {
  const scenario = { ...defaultScenario(), oneTimeLoadEnabled: true, oneTimeLoadGB: '105' };
  const result = calculateAutomatic(scenario);
  const uncompressed = calculateAutomatic({ ...scenario, fabricCompressionRatio: '1' });
  close(uncompressed.automatic.retainedGB, result.automatic.retainedGB * 7);
  close(uncompressed.automatic.hotGB, result.automatic.hotGB * 7);
  close(result.oneTime.retainedGB, 15);
  close(result.oneTime.firstMonthStorage, 15 * .023 * 15 / 30);
  close(uncompressed.oneTime.firstMonthStorage, result.oneTime.firstMonthStorage * 7);
  assert.equal(uncompressed.automatic.monthlyGB, result.automatic.monthlyGB);
  assert.equal(uncompressed.automatic.capacitySKU, result.automatic.capacitySKU);
  assert.equal(uncompressed.oneTime.computeCost, result.oneTime.computeCost);
  assert.deepEqual(uncompressed.datadog, result.datadog);
});

test('validation rejects invalid assumptions without silently clamping explicit edits', () => {
  const defaults = defaultScenario();
  for (const [key, values] of Object.entries({
    fabricHotDays: ['', '-1', '1.5', '16', 'Infinity'],
    fabricCompressionRatio: ['', '0', '.99', '-7', 'Infinity', '1e13'],
  })) {
    for (const value of values) {
      const scenario = { ...defaults, [key]: value };
      assert.ok(validateAutomaticScenario(scenario)[key], `${key}: ${value}`);
      assert.throws(() => calculateAutomatic(scenario));
    }
  }
  assert.deepEqual(validateAutomaticScenario({ ...defaults, fabricHotDays: '0', fabricCompressionRatio: '7.5' }), {});
});

test('version 1 files default only missing storage inputs and round-trip explicit assumptions', () => {
  const scenario = { ...defaultScenario(), fabricRetentionDays: '3', fabricHotDays: '0', fabricCompressionRatio: '4.5' };
  const doc = exportDocument('Datadog', initialPlan(), scenario);
  const restore = () => restoreDocument(JSON.stringify(doc)).scenario;
  assert.equal(restore().fabricHotDays, '0');
  assert.equal(restore().fabricCompressionRatio, '4.5');
  assert.equal(doc.calculation.automatic.hotGB, 0);
  close(doc.calculation.automatic.retainedGB, 13 * 3 / 4.5);
  delete doc.scenario.fabricHotDays;
  delete doc.scenario.fabricCompressionRatio;
  assert.equal(restore().fabricHotDays, '3');
  assert.equal(restore().fabricCompressionRatio, '7');
  doc.scenario.fabricHotDays = '7';
  assert.throws(restore, /invalid numbers/);
});
