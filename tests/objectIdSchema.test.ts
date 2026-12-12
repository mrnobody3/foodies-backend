import { describe, expect, it } from 'vitest';
import { generateId } from '../src/helpers/generateId.ts';
import { generateOpenApiDocument } from '../src/openapi.ts';
import { objectIdSchema } from '../src/schemas/common.schemas.ts';
// Register the OpenAPI paths that use objectIdSchema
import '../src/schemas/recipes.schemas.ts';
import '../src/schemas/users.schemas.ts';

describe('objectIdSchema', () => {
  it('accepts ids from generateId() and from the seed data', () => {
    expect(objectIdSchema.safeParse(generateId()).success).toBe(true);
    expect(objectIdSchema.safeParse('6462a8f74c3d0ddd28897fcd').success).toBe(
      true,
    );
    expect(objectIdSchema.safeParse('6462A8F74C3D0DDD28897FCD').success).toBe(
      true,
    );
  });

  it('rejects invalid ids', () => {
    const invalid = [
      '',
      'abc',
      '6462a8f74c3d0ddd28897fc',
      '6462a8f74c3d0ddd28897fcz',
    ];
    for (const id of invalid) {
      expect(objectIdSchema.safeParse(id).success).toBe(false);
    }
  });
});

describe('OpenAPI document', () => {
  // OpenAPI patterns have no flags: a regex like /.../i became "^...$/i",
  // and Swagger UI rejected every valid id on the client side
  it('describes ids with a pattern without regex flags', () => {
    const doc = JSON.stringify(generateOpenApiDocument());

    expect(doc).toContain('[a-fA-F\\\\d]{24}');
    expect(doc).not.toMatch(/\$\/[a-z]+"/);
  });
});
