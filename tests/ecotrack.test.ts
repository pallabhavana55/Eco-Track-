import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateEmissions } from '../server/carbonEngine.ts';
import { generateSustainabilityRecommendations } from '../server/aiService.ts';

test('Transportation calculation multiplies distance, trips, and factor accurately', async () => {
  const result = await calculateEmissions({
    category: 'transportation',
    activityType: 'car',
    quantity: 10,
    trips: 2,
    unit: 'km',
  });
  assert.equal(result.normalizedQuantity, 20);
  assert.equal(result.emissions, 3.42);
  assert.equal(result.calculationSource, 'locally_estimated');
});

test('Transportation converts miles to km accurately', async () => {
  const result = await calculateEmissions({
    category: 'transportation',
    activityType: 'bus',
    quantity: 10,
    trips: 1,
    unit: 'miles',
  });
  assert.ok(Math.abs(result.normalizedQuantity - 16.093) < 0.01);
  assert.ok(result.emissions > 1.4 && result.emissions < 1.5);
});

test('Food calculation uses category-specific portion factors', async () => {
  const vegan = await calculateEmissions({
    category: 'food',
    activityType: 'vegan',
    quantity: 2,
  });
  const beef = await calculateEmissions({
    category: 'food',
    activityType: 'beef',
    quantity: 1,
  });
  assert.equal(vegan.emissions, 0.9);
  assert.equal(beef.emissions, 6.8);
});

test('Electricity calculation applies country-specific grid factor', async () => {
  const france = await calculateEmissions({
    category: 'energy',
    activityType: 'electricity',
    quantity: 10,
    country: 'France',
  });
  const india = await calculateEmissions({
    category: 'energy',
    activityType: 'electricity',
    quantity: 10,
    country: 'India',
  });
  assert.equal(france.emissions, 0.56);
  assert.equal(india.emissions, 7.08);
});

test('Rejects negative quantities', async () => {
  await assert.rejects(
    () =>
      calculateEmissions({
        category: 'food',
        activityType: 'vegan',
        quantity: -5,
      }),
    /non-negative/
  );
});

test('AI recommendation service returns 4 grounded recommendations with fallback', async () => {
  const res = await generateSustainabilityRecommendations({
    userName: 'Test User',
    country: 'United States',
    dailyBudget: 12,
    weeklyBudget: 80,
    monthlyBudget: 320,
    todayTotal: 15.2,
    weeklyTotal: 64.5,
    monthlyTotal: 210,
    byCategory: {
      transportation: 120,
      food: 55,
      energy: 35,
    },
    topActivities: [
      { category: 'transportation', label: 'Passenger Car (Petrol)', emissions: 6.84, quantity: 40, unit: 'km' },
    ],
    currentStreak: 4,
  });
  assert.equal(res.recommendations.length, 4);
  assert.ok(['groq', 'gemini', 'rule_engine'].includes(res.provider));
});
