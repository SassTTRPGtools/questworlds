'use strict';

function parseRating(text) {
  const match = /^(\d+)(?:M(\d+)?|(●+))?$/i.exec(text.trim());
  if (!match) return null;
  const base = Number(match[1]);
  const hasMastery = /[M●]/i.test(text);
  if (hasMastery && (base < 1 || base > 20)) return null;
  const mastery = Number(match[2] || match[3]?.length || (hasMastery ? 1 : 0));
  if (hasMastery && mastery < 1) return null;
  const rating = base + 20 * mastery;
  return Number.isSafeInteger(rating) ? rating : null;
}

function formatRating(rating) {
  if (!Number.isSafeInteger(rating) || rating < 0) return '';
  if (rating <= 20) return String(rating);
  const mastery = Math.floor((rating - 1) / 20);
  const base = rating - 20 * mastery;
  return base + 'M' + (mastery === 1 ? '' : mastery);
}

function parseBonus(text) {
  const value = text.trim();
  if (!/^\+?\d+$/.test(value)) return null;
  const bonus = Number(value.replace(/^\+/, ''));
  return Number.isSafeInteger(bonus) ? bonus : null;
}

function abilityTarget(entry, parent) {
  if (!parent) return formatRating(parseRating(entry.rating));
  const rating = parseRating(parent.rating);
  const bonus = parseBonus(entry.bonus);
  return rating === null || bonus === null ? '' : formatRating(rating + bonus);
}

function adjustedTarget(target, modifier) {
  const rating = parseRating(target);
  if (rating === null) return '';
  return formatRating(Math.max(0, rating + modifier));
}
