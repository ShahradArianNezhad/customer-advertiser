'use strict';

const SUPPORTED = ['name', 'points', 'tier', 'total_spent', 'last_visit', 'birthday_points'];

// Personalize a message template using a customer context object.
// context: { name, points, tier, total_spent, last_visit, birthday_points }
// `formatSpent` is a function (amount) => string used to render total_spent.
function personalize(template, context = {}, formatSpent = (v) => v) {
  if (!template) return '';
  let result = template;
  const values = {
    name: context.name != null ? String(context.name) : '',
    points: context.points != null ? String(context.points) : '0',
    tier: context.tier != null ? String(context.tier) : '',
    total_spent: context.total_spent != null ? formatSpent(context.total_spent) : '',
    last_visit: context.last_visit != null ? String(context.last_visit) : '',
    birthday_points: context.birthday_points != null ? String(context.birthday_points) : ''
  };
  for (const key of SUPPORTED) {
    const token = `{${key}}`;
    if (result.includes(token)) {
      result = result.split(token).join(values[key]);
    }
  }
  return result;
}

function listPlaceholders() {
  return SUPPORTED;
}

module.exports = { personalize, listPlaceholders, SUPPORTED };
