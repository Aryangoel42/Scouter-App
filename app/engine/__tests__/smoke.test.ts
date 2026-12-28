import { levelsData } from '../../content';

describe('content smoke check', () => {
  it('loads all 16 levels from levels.json', () => {
    expect(levelsData.levels).toHaveLength(16);
    expect(levelsData.levels[0]?.form.short).toBe('BASE');
    expect(levelsData.levels[15]?.form.short).toBe('PUI');
  });
});
