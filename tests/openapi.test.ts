import { describe, expect, it } from 'vitest';

// Importing the app loads every route, which registers its OpenAPI paths
import '../app.ts';
import { generateOpenApiDocument } from '../src/openapi.ts';

describe('OpenAPI document', () => {
  const doc = generateOpenApiDocument();

  it.each(['/api/recipes', '/api/recipes/popular', '/api/recipes/{id}'])(
    'documents public GET %s',
    (path) => {
      const operation = doc.paths[path]?.get;

      expect(operation).toBeDefined();
      expect(operation).not.toHaveProperty('security');
      expect(operation).toHaveProperty([
        'responses',
        '200',
        'content',
        'application/json',
      ]);
    },
  );

  it('keeps the recipe filters optional', () => {
    const parameters = doc.paths['/api/recipes']?.get?.parameters;

    expect(parameters).toHaveLength(5);
    for (const parameter of parameters ?? []) {
      expect(parameter).toMatchObject({ in: 'query', required: false });
    }
  });

  it('uses a host-independent server URL', () => {
    expect(doc.servers).toEqual([{ url: '/' }]);
  });
});
