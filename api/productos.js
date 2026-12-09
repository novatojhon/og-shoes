const SHEET_ID = process.env.SHEET_ID || '1tUSAbTACyLoLdQjcXkHMZZty55siiOwUGfvwexW5QLM';
const GID = process.env.SHEET_GID || '0';

function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQ = false;
      else field += c;
    } else {
      if (c === '"') inQ = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (c !== '\r') field += c;
    }
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

module.exports = async (req, res) => {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID}`;
    const r = await fetch(url);
    if (!r.ok) {
      return res.status(502).json({ error: 'No se pudo leer la hoja. Verifica que esté compartida como "Cualquier persona con el enlace".' });
    }
    const rows = parseCSV(await r.text());
    rows.shift();

    const catalogo = {};
    for (const f of rows) {
      const [marca = '', descripcion = '', talla = '', precio = '', cantidad = '', img1 = '', img2 = ''] = f;
      if (!descripcion.trim()) continue;
      const key = marca + '|' + descripcion;
      if (!catalogo[key]) {
        catalogo[key] = { marca, nombre: descripcion, precio, img: img1, img2, tallas: [] };
      }
      catalogo[key].tallas.push({ talla, stock: parseInt(cantidad, 10) || 0 });
    }

    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    res.status(200).json(Object.values(catalogo));
  } catch (e) {
    res.status(500).json({ error: 'Error interno: ' + e.message });
  }
};
