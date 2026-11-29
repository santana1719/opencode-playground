import { Router, type ErrorRequestHandler, type Request, type Response } from 'express';
import { DemoDataUnavailableError } from '../repositories/demo-entries.ts';
import type { DemoEntriesRepository } from '../types/demo-entries.ts';

export function createDemoEntriesRouter(repository: DemoEntriesRepository): Router {
  const router = Router();

  router.get('/', async (_request: Request, response: Response) => {
    try {
      const entries = await repository.list();
      response.json({ entries });
    } catch {
      throw new DemoDataUnavailableError();
    }
  });

  return router;
}

export const handleDemoDataError: ErrorRequestHandler = (error, _request, response, next) => {
  if (error instanceof DemoDataUnavailableError) {
    response.status(500).json({
      error: { code: 'DEMO_DATA_UNAVAILABLE', message: error.message },
    });
    return;
  }
  next(error);
};
