import { complexityPlugin } from '../src/complexity/complexity.plugin';

describe('Complexity Plugin', () => {
  it('should create a plugin', () => {
    const plugin = complexityPlugin({ maxDepth: 10, maxComplexity: 1000 });
    expect(plugin).toBeDefined();
    expect(plugin.requestDidStart).toBeDefined();
  });
});
