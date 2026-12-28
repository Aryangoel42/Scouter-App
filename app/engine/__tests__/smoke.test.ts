import { getAllLevels, getFormName } from '..';

describe('content smoke check', () => {
  it('loads all 16 levels through engine content loader', () => {
    expect(getAllLevels()).toHaveLength(16);
    expect(getFormName(1, 'short')).toBe('BASE');
    expect(getFormName(16, 'short')).toBe('PUI');
  });
});
