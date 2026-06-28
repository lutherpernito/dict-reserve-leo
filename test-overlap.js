// Simple validation script to test overlap logic
const assert = require('assert');

// The overlap check logic we implemented:
// sDate <= resEnd && eDate >= resStart
function checkOverlap(startA, endA, startB, endB) {
  const sDate = new Date(startA);
  const eDate = new Date(endA);
  const resStart = new Date(startB);
  const resEnd = new Date(endB);
  
  return (sDate <= resEnd && eDate >= resStart);
}

console.log('Running date overlap validation checks...');

try {
  // Test case 1: Completely separate dates (no overlap)
  assert.strictEqual(
    checkOverlap('2026-06-03', '2026-06-07', '2026-06-08', '2026-06-12'),
    false,
    'Separate intervals should not overlap'
  );

  // Test case 2: Partial overlap
  assert.strictEqual(
    checkOverlap('2026-06-03', '2026-06-07', '2026-06-05', '2026-06-10'),
    true,
    'Partially overlapping intervals should trigger overlap'
  );

  // Test case 3: Touching on boundary (inclusive overlap)
  assert.strictEqual(
    checkOverlap('2026-06-03', '2026-06-07', '2026-06-07', '2026-06-10'),
    true,
    'Touching intervals should trigger overlap (inclusive boundary)'
  );

  // Test case 4: Interval B inside Interval A
  assert.strictEqual(
    checkOverlap('2026-06-01', '2026-06-15', '2026-06-05', '2026-06-10'),
    true,
    'Inner interval should trigger overlap'
  );

  // Test case 5: Interval A inside Interval B
  assert.strictEqual(
    checkOverlap('2026-06-05', '2026-06-10', '2026-06-01', '2026-06-15'),
    true,
    'Outer interval should trigger overlap'
  );

  console.log('✓ All 5 overlap assertions passed successfully!');
} catch (err) {
  console.error('FAIL: Overlap validation assertion error:', err.message);
  process.exit(1);
}
