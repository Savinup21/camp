// Rest ring (design polish Part 1): drawn from the stored timestamps, never from a counted interval.
import { ringFraction } from '../../src/ui/logger/restRing';

it('full at the start, half way through, empty at and after the end', () => {
  expect(ringFraction(1000, 1000, 61000)).toBe(1);
  expect(ringFraction(31000, 1000, 61000)).toBe(0.5);
  expect(ringFraction(61000, 1000, 61000)).toBe(0);
  expect(ringFraction(90000, 1000, 61000)).toBe(0);
});

it('+30 s extends the end: the ring grows back from the same start', () => {
  expect(ringFraction(31000, 1000, 91000)).toBeCloseTo(2 / 3, 10);
});

it('never outside 0..1, and a zero-length rest reads as done', () => {
  expect(ringFraction(0, 1000, 61000)).toBe(1);
  expect(ringFraction(5000, 5000, 5000)).toBe(0);
});
