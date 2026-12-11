import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';

/**
 * The shape of `content` depends on the page, so it is checked against the
 * page schema in the service (`validateContent`), not by decorators here.
 */
export class SavePageContentDraftDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Page document shaped by its schema (GET /content/schemas)',
    example: { title: 'Часті запитання', items: [] },
  })
  @IsObject()
  readonly content: Record<string, unknown>;
}
