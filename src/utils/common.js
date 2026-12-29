export const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export const isScalar = (v) => ['string', 'number', 'boolean'].includes(typeof v);

export const h = (tag, cls, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
};

export const hash = (s) => {
  let x = 5381;
  for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0;
  return (x >>> 0).toString(36);
};

export const clone = (o) => JSON.parse(JSON.stringify(o));
export const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
