'use strict';

// Persian (Farsi) validation messages for all zod schemas app-wide.
// Requiring this module installs a global error map, so every validation
// error surfaced to the UI is localized without touching individual schemas.
const zod = require('zod');

const TYPE_LABELS = {
  string: 'متن',
  number: 'عدد',
  boolean: 'بولین',
  array: 'آرایه',
  object: 'شیء',
  integer: 'عدد صحیح',
  date: 'تاریخ'
};

zod.setErrorMap((issue, ctx) => {
  switch (issue.code) {
    case 'invalid_type':
      if (issue.received === 'undefined' || issue.received === 'null') {
        return { message: 'این فیلد الزامی است.' };
      }
      return { message: `مقدار ${TYPE_LABELS[issue.expected] || issue.expected} نامعتبر است.` };
    case 'too_small': {
      if (issue.type === 'string') {
        if (issue.minimum === 1) return { message: 'این فیلد الزامی است.' };
        return { message: `این فیلد باید حداقل ${issue.minimum} کاراکتر باشد.` };
      }
      return { message: `مقدار باید حداقل ${issue.minimum} باشد.` };
    }
    case 'too_big':
      return { message: `مقدار باید حداکثر ${issue.maximum} باشد.` };
    case 'invalid_string':
      if (issue.validation === 'email') return { message: 'قالب ایمیل نامعتبر است.' };
      if (issue.validation === 'url') return { message: 'قالب پیوند نامعتبر است.' };
      if (issue.validation === 'regex') return { message: 'قالب واردشده نامعتبر است.' };
      return { message: 'قالب واردشده نامعتبر است.' };
    case 'invalid_enum_value':
      return { message: `مقدار مجاز نیست. گزینه‌های معتبر: ${(issue.options || []).join('، ')}` };
    case 'unrecognized_keys':
      return { message: 'فیلدهای ناشناخته ارسال شده است.' };
    case 'invalid_union':
      return { message: 'مقدار واردشده نامعتبر است.' };
    case 'custom':
      return { message: issue.message || 'مقدار نامعتبر است.' };
    default:
      return { message: ctx.defaultError };
  }
});

module.exports = zod;
