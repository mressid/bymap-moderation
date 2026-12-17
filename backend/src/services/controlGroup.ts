// Control group of a campaign: a random 10% of the audience that is NOT notified, so that the effect of
// the campaign can be measured afterwards by comparing the two groups. The choice is random but
// reproducible: the same audience and the same seed always give the same group.
import { CAMPAIGN_CONTROL_RATIO } from '../constants';
import { seededShuffle } from '../utils/seededRandom';

export function splitControlGroup(
  userIds: string[],
  seed: string,
  ratio = CAMPAIGN_CONTROL_RATIO,
): { control: string[]; notified: string[] } {
  // Sort first: the database may return the audience in any order, and the result must not depend on it.
  const shuffled = seededShuffle([...userIds].sort(), seed);
  const size = Math.round(userIds.length * ratio); // 10% of 50 users = 5; of 4 users = 0
  const control = new Set(shuffled.slice(0, size));
  return {
    control: [...control],
    notified: userIds.filter((id) => !control.has(id)), // keeps the original order
  };
}
