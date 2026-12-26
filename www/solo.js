// Dove stanno pagine e file: su un server sono file separati, in Gettone.html è tutto dentro la pagina.
export const solo = !!globalThis.__SOLO;
export const LIB = solo ? location.pathname : 'index.html', GAME = solo ? '?id=' : 'play.html?id=';
export const bytes = path => {
  const n = document.querySelector(`script[data-f="${path}"]`); if (!n) return null;
  const s = atob(n.textContent), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u;
};
export const load = path => solo ? Promise.resolve(new Response(bytes(path))) : fetch(path);
