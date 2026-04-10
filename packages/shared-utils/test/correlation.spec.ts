import { CorrelationIdMiddleware, getCorrelationId, correlationStorage } from '../src/correlation';

describe('CorrelationIdMiddleware', () => {
  let middleware: CorrelationIdMiddleware;

  beforeEach(() => {
    middleware = new CorrelationIdMiddleware();
  });

  it('should generate a correlation ID if none provided', (done) => {
    const req: any = { headers: {} };
    const res: any = { setHeader: jest.fn() };

    middleware.use(req, res, () => {
      expect(req.headers['x-correlation-id']).toBeDefined();
      expect(req.headers['x-correlation-id']).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
      expect(res.setHeader).toHaveBeenCalledWith('x-correlation-id', req.headers['x-correlation-id']);
      done();
    });
  });

  it('should preserve existing correlation ID', (done) => {
    const req: any = { headers: { 'x-correlation-id': 'existing-id' } };
    const res: any = { setHeader: jest.fn() };

    middleware.use(req, res, () => {
      expect(req.headers['x-correlation-id']).toBe('existing-id');
      expect(res.setHeader).toHaveBeenCalledWith('x-correlation-id', 'existing-id');
      done();
    });
  });

  it('should be accessible via getCorrelationId inside middleware', (done) => {
    const req: any = { headers: { 'x-correlation-id': 'test-corr-id' } };
    const res: any = { setHeader: jest.fn() };

    middleware.use(req, res, () => {
      expect(getCorrelationId()).toBe('test-corr-id');
      done();
    });
  });
});
