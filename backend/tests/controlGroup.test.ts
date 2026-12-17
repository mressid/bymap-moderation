import { splitControlGroup } from '../src/services/controlGroup';
import { createRng, seededShuffle } from '../src/utils/seededRandom';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `user-${String(i).padStart(3, '0')}`);

describe('seeded random generator', () => {
  it('gives the same numbers for the same seed, and other numbers for another seed', () => {
    const a = createRng('abc');
    const b = createRng('abc');
    const c = createRng('abd');
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
  });

  it('only gives numbers in [0, 1)', () => {
    const rng = createRng('range');
    for (let i = 0; i < 1000; i++) {
      const x = rng();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('shuffles reproducibly, keeps every item once, and does not change its input', () => {
    const input = ids(30);
    const copy = [...input];
    const one = seededShuffle(input, 'seed-1');
    expect(seededShuffle(input, 'seed-1')).toEqual(one);
    expect(seededShuffle(input, 'seed-2')).not.toEqual(one);
    expect([...one].sort()).toEqual(copy);
    expect(input).toEqual(copy);
  });
});

describe('splitControlGroup (10% control group)', () => {
  it('is reproducible: the same audience and seed always give the same group', () => {
    const audience = ids(100);
    expect(splitControlGroup(audience, 'campaign-42').control).toEqual(splitControlGroup(audience, 'campaign-42').control);
  });

  it('does not depend on the order in which the database returns the audience', () => {
    const audience = ids(100);
    const reversed = [...audience].reverse();
    expect([...splitControlGroup(reversed, 'x').control].sort()).toEqual([...splitControlGroup(audience, 'x').control].sort());
  });

  it('gives another group for another seed', () => {
    const audience = ids(100);
    expect(splitControlGroup(audience, 'seed-A').control.sort()).not.toEqual(splitControlGroup(audience, 'seed-B').control.sort());
  });

  it('takes 10% of the audience', () => {
    expect(splitControlGroup(ids(100), 's').control).toHaveLength(10);
    expect(splitControlGroup(ids(50), 's').control).toHaveLength(5);
    expect(splitControlGroup(ids(41), 's').control).toHaveLength(4); // 4.1 rounds to 4
  });

  it('control group and notified group never overlap and together are the whole audience', () => {
    const audience = ids(60);
    const { control, notified } = splitControlGroup(audience, 'split');
    expect(control.filter((id) => notified.includes(id))).toEqual([]);
    expect([...control, ...notified].sort()).toEqual(audience);
    expect(notified).toEqual(audience.filter((id) => !control.includes(id))); // original order kept
  });

  it('handles tiny and empty audiences, and other ratios', () => {
    expect(splitControlGroup([], 's')).toEqual({ control: [], notified: [] });
    expect(splitControlGroup(ids(4), 's').control).toHaveLength(0); // 0.4 rounds to 0: nobody is held back
    expect(splitControlGroup(ids(10), 's', 0).control).toHaveLength(0);
    expect(splitControlGroup(ids(10), 's', 0.5).control).toHaveLength(5);
  });

  it('is fair: over many seeds every user is picked about as often as the others', () => {
    const audience = ids(20);
    const counts = new Map<string, number>();
    for (let seed = 0; seed < 600; seed++) {
      for (const id of splitControlGroup(audience, `seed-${seed}`, 0.5).control) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    for (const id of audience) {
      const share = (counts.get(id) ?? 0) / 600;
      expect(share).toBeGreaterThan(0.4); // expected 0.5
      expect(share).toBeLessThan(0.6);
    }
  });
});
