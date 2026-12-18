import { marketLinks, routeMap } from '../content';

export function pathFor(lang, key) {
  return routeMap[lang][key];
}

export function alternatePath(lang, key) {
  const alternate = Object.keys(routeMap).find((code) => code !== lang);
  return pathFor(alternate || lang, key);
}

export function marketHrefFor(lang) {
  return marketLinks[lang] || marketLinks.zh;
}
