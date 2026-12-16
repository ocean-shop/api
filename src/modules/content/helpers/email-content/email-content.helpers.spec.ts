import { CONTENT_EMAIL_VARIABLE_FORMAT } from '../../constants/content-email.constants';
import type {
  ContentEmailVariable,
  ContentField,
} from '../../models/content.models';
import {
  escapeEmailHtml,
  renderEmailContent,
  renderEmailHtml,
  renderEmailSubject,
  resolveEmailTexts,
  toSiteEmailValues,
} from './email-content.helpers';

const STRONG = '<b style="color:#111c2d;">';
const LINK_STYLE = 'style="color:#00685f;"';

describe('email content helpers', () => {
  describe('escapeEmailHtml', () => {
    it('should escape HTML special characters', () => {
      expect(escapeEmailHtml(`<a href="x">'&'</a>`)).toBe(
        '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
      );
    });
  });

  describe('renderEmailHtml', () => {
    it('should escape admin text instead of rendering it as HTML', () => {
      expect(renderEmailHtml('<script>alert(1)</script> {{code}}', {})).toBe(
        '&lt;script&gt;alert(1)&lt;/script&gt; {{code}}',
      );
    });

    it('should fill known placeholders with escaped values', () => {
      const result = renderEmailHtml('Привіт, {firstName}! Код {count}.', {
        firstName: '<b>Олена</b>',
        count: 3,
      });

      expect(result).toBe('Привіт, &lt;b&gt;Олена&lt;/b&gt;! Код 3.');
    });

    it('should render empty values as nothing', () => {
      expect(
        renderEmailHtml('[{firstName}][{other}]', {
          firstName: null,
          other: undefined,
        }),
      ).toBe('[][]');
    });

    it('should keep unknown placeholders as typed', () => {
      expect(renderEmailHtml('Номер {orderNumbr}', { orderNumber: '1' })).toBe(
        'Номер {orderNumbr}',
      );
    });

    it('should not read inherited properties as placeholders', () => {
      expect(renderEmailHtml('{constructor}', {})).toBe('{constructor}');
    });

    it('should format values by their variable format', () => {
      const formats = new Map([
        ['orderNumber', CONTENT_EMAIL_VARIABLE_FORMAT.STRONG],
        ['phone', CONTENT_EMAIL_VARIABLE_FORMAT.PHONE],
        ['email', CONTENT_EMAIL_VARIABLE_FORMAT.EMAIL],
      ] as const);

      const result = renderEmailHtml(
        '#{orderNumber} {phone} {email}',
        { orderNumber: '42', phone: '0 800 300 500', email: 'help@ocean.ua' },
        formats,
      );

      expect(result).toBe(
        `#${STRONG}42</b> <a href="tel:0800300500" ${LINK_STYLE}>0 800 300 500</a> <a href="mailto:help@ocean.ua" ${LINK_STYLE}>help@ocean.ua</a>`,
      );
    });

    it('should render a formatted empty value as nothing', () => {
      const formats = new Map([
        ['phone', CONTENT_EMAIL_VARIABLE_FORMAT.PHONE],
      ] as const);

      expect(renderEmailHtml('Тел: {phone}', { phone: '' }, formats)).toBe(
        'Тел: ',
      );
    });

    it('should turn valid markdown links into anchors', () => {
      expect(
        renderEmailHtml('Сайт: [ocean.ua](https://ocean.ua?a=1&b=2).', {}),
      ).toBe(
        `Сайт: <a href="https://ocean.ua?a=1&amp;b=2" ${LINK_STYLE}>ocean.ua</a>.`,
      );
    });

    it('should leave links with a disallowed scheme as text', () => {
      expect(renderEmailHtml('[клік](javascript:alert(1))', {})).toBe(
        '[клік](javascript:alert(1))',
      );
    });

    it('should convert line breaks to <br>', () => {
      expect(renderEmailHtml('Рядок 1\r\nРядок 2\n\nАбзац', {})).toBe(
        'Рядок 1<br>Рядок 2<br><br>Абзац',
      );
    });
  });

  describe('renderEmailSubject', () => {
    it('should fill placeholders as plain text on a single line', () => {
      expect(
        renderEmailSubject('  Замовлення #{orderNumber}\nвід {name} {x} ', {
          orderNumber: '42',
          name: '<Іван>',
        }),
      ).toBe('Замовлення #42 від <Іван> {x}');
    });

    it('should keep links as typed and render empty values as nothing', () => {
      expect(renderEmailSubject('[a](https://b) {name}', { name: null })).toBe(
        '[a](https://b)',
      );
    });
  });

  describe('resolveEmailTexts', () => {
    const fields: ContentField[] = [
      {
        kind: 'text',
        key: 'subject',
        label: 'S',
        maxLength: 10,
        required: true,
      },
      { kind: 'text', key: 'title', label: 'T', maxLength: 10, required: true },
      { kind: 'text', key: 'footer', label: 'F', maxLength: 10 },
    ];
    const defaults = { subject: 'Def S', title: 'Def T', footer: 'Def F' };

    it('should return the stored value of every field', () => {
      expect(
        resolveEmailTexts(
          fields,
          { subject: 'S', title: 'T', footer: 'F', extra: 'x' },
          defaults,
        ),
      ).toEqual({ subject: 'S', title: 'T', footer: 'F' });
    });

    it('should fall back to defaults for missing required fields only', () => {
      expect(resolveEmailTexts(fields, { subject: 'S' }, defaults)).toEqual({
        subject: 'S',
        title: 'Def T',
        footer: '',
      });
    });

    it('should return empty strings when there is no usable default', () => {
      expect(resolveEmailTexts(fields, { title: 1 }, {})).toEqual({
        subject: '',
        title: '',
        footer: '',
      });
    });
  });

  describe('toSiteEmailValues', () => {
    it('should map the site page contacts to variables', () => {
      expect(
        toSiteEmailValues({
          siteName: 'Ocean',
          phone: '0 800',
          email: 'help@ocean.ua',
          supportHours: 'Щодня',
          map: { latitude: 1 },
        }),
      ).toEqual({
        siteName: 'Ocean',
        phone: '0 800',
        supportEmail: 'help@ocean.ua',
        supportHours: 'Щодня',
        address: null,
      });
    });
  });

  describe('renderEmailContent', () => {
    const variables: ContentEmailVariable[] = [
      {
        key: 'orderNumber',
        label: 'номер',
        format: CONTENT_EMAIL_VARIABLE_FORMAT.STRONG,
      },
      {
        key: 'paymentPhone',
        label: 'телефон',
        format: CONTENT_EMAIL_VARIABLE_FORMAT.PHONE,
        fallback: 'phone',
      },
      { key: 'phone', label: 'телефон підтримки' },
    ];

    it('should render the subject as text and the other fields as HTML', () => {
      const result = renderEmailContent(
        { subject: 'Замовлення #{orderNumber}', title: 'Номер {orderNumber}' },
        variables,
        { orderNumber: '42', phone: '0 800' },
      );

      expect(result).toEqual({
        subject: 'Замовлення #42',
        texts: { title: `Номер ${STRONG}42</b>` },
      });
    });

    it('should use a fallback variable when the value is empty', () => {
      const result = renderEmailContent(
        { subject: 'S', text: '{paymentPhone}' },
        variables,
        { paymentPhone: null, phone: '0 800' },
      );

      expect(result.texts.text).toBe(
        `<a href="tel:0800" ${LINK_STYLE}>0 800</a>`,
      );
    });

    it('should keep a set value over its fallback', () => {
      const result = renderEmailContent({ text: '{paymentPhone}' }, variables, {
        paymentPhone: '+380',
        phone: '0 800',
      });

      expect(result).toEqual({
        subject: '',
        texts: { text: `<a href="tel:+380" ${LINK_STYLE}>+380</a>` },
      });
    });
  });
});
