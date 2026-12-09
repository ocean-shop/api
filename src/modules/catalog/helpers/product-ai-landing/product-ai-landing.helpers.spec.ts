import { PRODUCT_AI_LANDING_LIMITS } from '../../constants/product-ai-landing.constants';
import { ProductAiLandingStatus } from '../../entities/enums/product-ai-landing.enum';
import {
  buildAiLandingFacts,
  buildAiLandingInput,
  getAiLandingImageUrls,
  parseAiLandingContent,
  toStorefrontAiLanding,
} from './product-ai-landing.helpers';

const hero = {
  type: 'hero',
  title: '  Гідрокостюм 5 мм  ',
  subtitle: 'Тепло у холодній воді',
  imageIndex: 0,
  ctaLabel: 'Купити',
};

const features = {
  type: 'features',
  title: 'Переваги',
  items: [
    { icon: 'shield', title: 'Міцний', text: 'Неопрен 5 мм' },
    { icon: 'droplet', title: 'Сухий', text: 'Герметичні шви' },
  ],
};

const product = {
  id: 'p1',
  shopId: 's1',
  name: 'Гідрокостюм',
  description: 'Неопрен 5 мм',
  price: '4500.00',
  oldPrice: null,
  available: true,
  useAiLanding: true,
  categories: [{ name: 'Дайвінг' }],
  tags: [{ name: 'новинка' }],
  attributes: [{ name: 'Товщина', value: '5 мм' }],
  variations: [
    {
      name: 'M',
      price: '4500.00',
      oldPrice: null,
      available: true,
      attributes: [
        { attributeType: { name: 'Розмір', value: 'M' } },
        { attributeType: undefined },
      ],
    },
  ],
  images: [
    { url: 'https://img/2.jpg', sort: 2 },
    { url: 'https://img/1.jpg', sort: 1 },
    { url: 'https://img/3.jpg', sort: 3 },
    { url: 'https://img/4.jpg', sort: 4 },
  ],
} as any;

describe('product-ai-landing helpers', () => {
  describe('parseAiLandingContent', () => {
    it('should keep valid sections, trim text and add the version', () => {
      const result = parseAiLandingContent({ sections: [hero, features] }, 2);

      expect(result).toEqual({
        version: 1,
        sections: [{ ...hero, title: 'Гідрокостюм 5 мм' }, features],
      });
    });

    it('should null image indexes that do not exist', () => {
      const result = parseAiLandingContent(
        {
          sections: [
            { ...hero, imageIndex: 5 },
            {
              type: 'highlight',
              title: 'Шви',
              text: 'Проклеєні',
              imageIndex: -1,
              imagePosition: 'center',
            },
          ],
        },
        2,
      );

      expect(result.sections).toEqual([
        { ...hero, title: 'Гідрокостюм 5 мм', imageIndex: null },
        {
          type: 'highlight',
          title: 'Шви',
          text: 'Проклеєні',
          imageIndex: null,
          imagePosition: 'left',
        },
      ]);
    });

    it('should parse specs and faq and cut text to the limits', () => {
      const result = parseAiLandingContent(
        {
          sections: [
            {
              type: 'specs',
              title: 'x'.repeat(500),
              rows: [
                { label: 'Товщина', value: '5 мм' },
                { label: 'Розмір', value: 'M' },
                { label: '', value: 'skip' },
              ],
            },
            {
              type: 'faq',
              title: 'Питання',
              items: [
                { question: 'Чи тепло?', answer: 'Так' },
                { question: 'Чи зручно?', answer: 'Так' },
              ],
            },
          ],
        },
        0,
      );

      expect(result.sections[0]).toEqual({
        type: 'specs',
        title: 'x'.repeat(PRODUCT_AI_LANDING_LIMITS.TITLE),
        rows: [
          { label: 'Товщина', value: '5 мм' },
          { label: 'Розмір', value: 'M' },
        ],
      });
      expect(result.sections[1].type).toBe('faq');
    });

    it('should drop duplicate, unknown and incomplete sections', () => {
      const result = parseAiLandingContent(
        {
          sections: [
            hero,
            { ...hero, title: 'Duplicate' },
            { type: 'video', title: 'Unknown' },
            { ...features, items: [features.items[0]] },
            { ...features, items: 'not-array' },
            { type: 'highlight', title: 'No text', text: '  ' },
            { type: 'specs', title: 'Few', rows: [{ label: 'a', value: 'b' }] },
            {
              type: 'faq',
              title: 'Bad',
              items: [{ question: 'q' }, { question: 'q2', answer: 'a' }],
            },
            { type: 'hero', title: '' },
            'garbage',
            {
              ...features,
              items: [
                ...features.items,
                { icon: 'rocket', title: 'Bad icon', text: '' },
                { icon: 'star', title: '', text: 'No title' },
              ],
            },
          ],
        },
        1,
      );

      expect(result.sections.map((section) => section.type)).toEqual([
        'hero',
        'features',
      ]);
      expect(result.sections[1]).toEqual(features);
    });

    it('should keep at most the max number of sections', () => {
      const result = parseAiLandingContent(
        {
          sections: [
            hero,
            features,
            {
              type: 'highlight',
              title: 'H',
              text: 'T',
              imageIndex: null,
              imagePosition: 'right',
            },
            {
              type: 'specs',
              title: 'S',
              rows: [
                { label: 'a', value: 'b' },
                { label: 'c', value: 'd' },
              ],
            },
            {
              type: 'faq',
              title: 'F',
              items: [
                { question: 'a', answer: 'b' },
                { question: 'c', answer: 'd' },
              ],
            },
          ],
        },
        1,
      );

      expect(result.sections).toHaveLength(
        PRODUCT_AI_LANDING_LIMITS.MAX_SECTIONS,
      );
    });

    it('should throw when the result has no sections', () => {
      expect(() => parseAiLandingContent(null, 0)).toThrow();
      expect(() => parseAiLandingContent({ sections: 'x' }, 0)).toThrow();
    });

    it('should throw when too few sections are valid', () => {
      expect(() => parseAiLandingContent({ sections: [hero] }, 1)).toThrow(
        'Landing result has too few valid sections',
      );
    });
  });

  describe('buildAiLandingFacts', () => {
    it('should keep only the facts the copy may use', () => {
      expect(buildAiLandingFacts(product)).toEqual({
        name: 'Гідрокостюм',
        description: 'Неопрен 5 мм',
        price: '4500.00',
        oldPrice: null,
        available: true,
        categories: ['Дайвінг'],
        tags: ['новинка'],
        attributes: [{ name: 'Товщина', value: '5 мм' }],
        variations: [
          {
            name: 'M',
            price: '4500.00',
            oldPrice: null,
            available: true,
            attributes: [{ name: 'Розмір', value: 'M' }],
          },
        ],
        imageCount: 3,
      });
    });

    it('should handle products without loaded relations', () => {
      const facts = buildAiLandingFacts({
        ...product,
        categories: undefined,
        tags: undefined,
        attributes: undefined,
        images: undefined,
        variations: [{ ...product.variations[0], attributes: undefined }],
      });

      expect(facts.categories).toEqual([]);
      expect(facts.tags).toEqual([]);
      expect(facts.attributes).toEqual([]);
      expect(facts.imageCount).toBe(0);
      expect(facts.variations[0].attributes).toEqual([]);
    });

    it('should return no variations when none are loaded', () => {
      expect(
        buildAiLandingFacts({ ...product, variations: undefined }).variations,
      ).toEqual([]);
    });
  });

  describe('getAiLandingImageUrls', () => {
    it('should return up to three image urls in sort order', () => {
      expect(getAiLandingImageUrls(product)).toEqual([
        'https://img/1.jpg',
        'https://img/2.jpg',
        'https://img/3.jpg',
      ]);
    });

    it('should return an empty list without images', () => {
      expect(getAiLandingImageUrls({ ...product, images: undefined })).toEqual(
        [],
      );
    });
  });

  describe('buildAiLandingInput', () => {
    it('should send the facts as JSON followed by the images', () => {
      const [message] = buildAiLandingInput(product);
      const content = message.content as any[];

      expect(message.role).toBe('user');
      expect(content[0].type).toBe('text');
      expect(content[0].text).toContain('"name":"Гідрокостюм"');
      expect(content.slice(1)).toEqual([
        { type: 'image', source: { type: 'url', url: 'https://img/1.jpg' } },
        { type: 'image', source: { type: 'url', url: 'https://img/2.jpg' } },
        { type: 'image', source: { type: 'url', url: 'https://img/3.jpg' } },
      ]);
    });
  });

  describe('toStorefrontAiLanding', () => {
    const generatedAt = new Date('2026-12-09T10:00:00.000Z');
    const content = { version: 1, sections: [] };
    const aiLanding = {
      status: ProductAiLandingStatus.READY,
      content,
      model: 'claude-sonnet-5-5',
      errorCode: null,
      generatedAt,
    };

    it('should expose only the public landing fields', () => {
      const result = toStorefrontAiLanding({ ...product, aiLanding });

      expect(result.aiLanding).toEqual({ content, generatedAt });
      expect(result.name).toBe('Гідрокостюм');
    });

    it('should keep the last content while a regeneration is pending', () => {
      const result = toStorefrontAiLanding({
        ...product,
        aiLanding: { ...aiLanding, status: ProductAiLandingStatus.PENDING },
      });

      expect(result.aiLanding).toEqual({ content, generatedAt });
    });

    it('should hide the landing when the flag is off', () => {
      const result = toStorefrontAiLanding({
        ...product,
        useAiLanding: false,
        aiLanding,
      });

      expect(result.aiLanding).toBeNull();
    });

    it('should return null when there is no content yet', () => {
      expect(
        toStorefrontAiLanding({
          ...product,
          aiLanding: { ...aiLanding, content: null },
        }).aiLanding,
      ).toBeNull();
      expect(
        toStorefrontAiLanding({ ...product, aiLanding: null }).aiLanding,
      ).toBeNull();
    });
  });
});
