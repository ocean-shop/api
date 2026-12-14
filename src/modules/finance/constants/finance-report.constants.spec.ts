import {
  PERIOD_QUERY_DOCS,
  REPORT_DATE_REGEX,
} from './finance-report.constants';

describe('PERIOD_QUERY_DOCS', () => {
  it('should contain the shopId, from and to query docs in order', () => {
    expect(PERIOD_QUERY_DOCS).toHaveLength(3);
    expect(PERIOD_QUERY_DOCS.map((doc) => doc.name)).toEqual([
      'shopId',
      'from',
      'to',
    ]);
  });

  it('should match the Swagger query docs contract', () => {
    expect(PERIOD_QUERY_DOCS).toEqual([
      { name: 'shopId', required: true, type: String, format: 'uuid' },
      { name: 'from', required: false, type: String, example: '2026-11-01' },
      { name: 'to', required: false, type: String, example: '2026-11-30' },
    ]);
  });

  it('should use date examples that match REPORT_DATE_REGEX', () => {
    expect(REPORT_DATE_REGEX.test(PERIOD_QUERY_DOCS[1].example)).toBe(true);
    expect(REPORT_DATE_REGEX.test(PERIOD_QUERY_DOCS[2].example)).toBe(true);
  });
});
