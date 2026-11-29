import { Router } from 'express';
import { applyDemoDataQuery, parseDemoDataQuery } from '../demo-query.ts';
import type { DemoEntriesRepository } from '../repositories/demo-entries.ts';
import {
  DemoDataUnavailableError,
  InvalidDemoDataQueryError,
  type DemoDataEntriesResponse,
} from '../types/demo-entries.ts';

export function createDemoEntriesRouter(repository: DemoEntriesRepository): Router {
  const router = Router();

  router.get('/', async (request, response, next) => {
    try {
      const query = parseDemoDataQuery(request.query);
      const entries = await repository.findAll();
      const body: DemoDataEntriesResponse = {
        entries: applyDemoDataQuery(entries, query),
      };
      response.json(body);
    } catch (error) {
      if (error instanceof InvalidDemoDataQueryError) {
        next(error);
        return;
      }
      next(error instanceof DemoDataUnavailableError ? error : new DemoDataUnavailableError());
    }
  });

  return router;
}
