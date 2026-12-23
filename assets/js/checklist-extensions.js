/*
Adds the checklist's extension data (species profile, distribution, types...) to the taxon pages
of every checklist on the portal:  /dataset/<GBIF dataset key>/taxon/<taxon ID>

The data is read live from ChecklistBank, which accepts "gbif-<GBIF dataset key>" as a dataset key.
New checklists therefore work without any changes here.
*/
(function () {
  'use strict';

  var API = 'https://api.checklistbank.org/dataset/gbif-';
  var PANEL_ID = 'checklist-extensions';

  // Section titles, in the order they are shown. Other extensions come after these, with their own name.
  var SECTIONS = {
    'gbif:SpeciesProfile': 'Perfil de la especie',
    'gbif:Distribution': 'Distribución',
    'gbif:TypesAndSpecimen': 'Tipos y especímenes',
    'gbif:Description': 'Descripciones',
    'dwc:MeasurementOrFact': 'Medidas y atributos',
    'gbif:Identifier': 'Identificadores',
    'gbif:Reference': 'Notas de las referencias'
  };

  // Not shown: the core record itself, and extensions the page already displays
  var SKIP_TYPES = ['dwc:Taxon', 'gbif:VernacularName', 'gbif:Multimedia', 'gbif:Image'];

  // Not shown: fields that only link the row to the taxon
  var SKIP_FIELDS = ['dwca:ID', 'dwc:taxonID'];

  // Field names in Spanish. Fields that are not listed are shown with their original name.
  var FIELDS = {
    habitat: 'Hábitat', lifeForm: 'Forma de vida', lifeStage: 'Estadio de vida',
    isInvasive: 'Invasora', isFreshwater: 'Dulceacuícola', isTerrestrial: 'Terrestre',
    isMarine: 'Marina', isExtinct: 'Extinta', isHybrid: 'Híbrido',
    locality: 'Localidad', locationID: 'ID de la ubicación', countryCode: 'Código del país', country: 'País',
    establishmentMeans: 'Medios de establecimiento', occurrenceStatus: 'Estado de presencia',
    threatStatus: 'Estado de amenaza', occurrenceRemarks: 'Comentarios',
    typeStatus: 'Tipo', typeDesignationType: 'Tipo de designación', typeDesignatedBy: 'Designado por',
    scientificName: 'Nombre científico', taxonRank: 'Categoría', sex: 'Sexo',
    catalogNumber: 'Número de catálogo', collectionCode: 'Código de la colección',
    institutionCode: 'Código de la institución', occurrenceID: 'ID del registro',
    recordedBy: 'Registrado por', verbatimEventDate: 'Fecha original', eventDate: 'Fecha',
    verbatimLabel: 'Etiqueta original', bibliographicCitation: 'Cita', description: 'Descripción',
    source: 'Fuente', identifier: 'Identificador', type: 'Tipo', language: 'Idioma',
    title: 'Título', creator: 'Autor', date: 'Fecha', references: 'Referencias',
    measurementType: 'Atributo', measurementValue: 'Valor', measurementUnit: 'Unidad',
    measurementRemarks: 'Comentarios', taxonRemarks: 'Comentarios'
  };

  var CSS =
    '#ID{padding:0 2rem 2rem;color:inherit}' +
    '#ID section{margin-top:1.5rem;padding-top:1.5rem}' +
    '#ID h3{font-size:1.125rem;font-weight:600;line-height:1.3;margin:0 0 .75rem;color:inherit}' +
    '#ID .ce-scroll{overflow-x:auto}' +
    '#ID table{width:100%;border-collapse:collapse;font-size:.875rem;background:none;margin:0}' +
    '#ID th,#ID td{text-align:start;vertical-align:top;padding:.5rem .75rem .5rem 0;border:0;border-bottom:1px solid #e2e8f0;color:inherit}' +
    '#ID th{font-weight:500;color:#64748b}' +
    '#ID .ce-record{margin-bottom:1.25rem}' +
    '#ID .ce-record th{width:30%}' +
    '#ID td{overflow-wrap:anywhere}' +
    '#ID a{color:rgb(var(--primary500));text-decoration:underline}' +
    '@media(max-width:768px){#ID{padding:0 1rem 1rem}}';

  var cache = {};

  function currentTaxon() {
    var m = /\/dataset\/([0-9a-f]{8}-[0-9a-f-]{27})\/taxon\/([^/]+)\/?$/i.exec(window.location.pathname);
    if (!m) return null;
    var id = m[2];
    try { id = decodeURIComponent(id); } catch (err) { /* keep as is */ }
    return { dataset: m[1], id: id, key: m[1] + '|' + id };
  }

  // The white card with the taxon name; the panel is added at the bottom of it
  function findCard() {
    var title = document.querySelector('#root .g-overflow-hidden > div > h2.g-text-2xl');
    return title ? title.parentElement.parentElement : null;
  }

  function load(taxon) {
    if (!cache[taxon.key]) {
      var url = API + taxon.dataset + '/verbatim?' + encodeURIComponent('dwca:ID') + '=' +
        encodeURIComponent(taxon.id) + '&limit=1000';
      cache[taxon.key] = fetch(url).then(function (res) {
        if (res.status === 404) return {};
        if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + url);
        return res.json();
      }).then(function (page) {
        return page.result || [];
      });
      cache[taxon.key].catch(function () { delete cache[taxon.key]; });
    }
    return cache[taxon.key];
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function localName(term) { return term.substring(term.indexOf(':') + 1); }

  function fieldLabel(term) {
    var name = localName(term);
    if (Object.prototype.hasOwnProperty.call(FIELDS, name)) return FIELDS[name];
    name = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  // Text, with web addresses as links
  function valueCell(value) {
    var td = el('td');
    String(value === undefined ? '' : value).split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:)\]])/).forEach(function (part, i) {
      if (i % 2) {
        var a = el('a', '', part);
        a.href = part; a.target = '_blank'; a.rel = 'noopener';
        td.appendChild(a);
      } else if (part) {
        td.appendChild(document.createTextNode(part));
      }
    });
    return td;
  }

  function visibleFields(record) {
    var terms = record.terms || {};
    return Object.keys(terms).filter(function (t) {
      return SKIP_FIELDS.indexOf(t) === -1 && terms[t] !== null && String(terms[t]).trim() !== '';
    });
  }

  function renderSection(type, records) {
    if (type === 'gbif:Reference') {
      // The citations are already under "Bibliography": only show references that have a note
      records = records.filter(function (r) {
        return visibleFields(r).some(function (t) { return ['description', 'taxonRemarks'].indexOf(localName(t)) > -1; });
      });
    }
    records = records.filter(function (r) { return visibleFields(r).length; });
    if (!records.length) return null;
    records.sort(function (a, b) { return (a.line || 0) - (b.line || 0); });

    var section = el('section');
    section.appendChild(el('h3', '', SECTIONS[type] || fieldLabel(type)));

    var columns = [];
    var longText = false;
    records.forEach(function (r) {
      visibleFields(r).forEach(function (t) {
        if (columns.indexOf(t) === -1) columns.push(t);
        if (String(r.terms[t]).length > 60) longText = true;
      });
    });

    if (columns.length <= 6 && !longText) {
      // Short values: one table, one row per record
      var scroll = el('div', 'ce-scroll');
      var table = el('table');
      var head = el('tr');
      columns.forEach(function (t) { head.appendChild(el('th', '', fieldLabel(t))); });
      table.appendChild(el('thead')).appendChild(head);
      var body = table.appendChild(el('tbody'));
      records.forEach(function (r) {
        var row = body.appendChild(el('tr'));
        columns.forEach(function (t) { row.appendChild(valueCell(r.terms[t])); });
      });
      scroll.appendChild(table);
      section.appendChild(scroll);
    } else {
      // Many fields or long texts: one block per record
      records.forEach(function (r) {
        var block = el('table', 'ce-record');
        var tbody = block.appendChild(el('tbody'));
        visibleFields(r).forEach(function (t) {
          var row = tbody.appendChild(el('tr'));
          row.appendChild(el('th', '', fieldLabel(t)));
          row.appendChild(valueCell(r.terms[t]));
        });
        section.appendChild(block);
      });
    }
    return section;
  }

  function renderPanel(taxon, records) {
    var panel = el('div');
    panel.id = PANEL_ID;
    panel.setAttribute('data-taxon', taxon.key);
    var groups = {};
    records.forEach(function (r) {
      if (!r.type || SKIP_TYPES.indexOf(r.type) > -1) return;
      (groups[r.type] = groups[r.type] || []).push(r);
    });
    var known = Object.keys(SECTIONS).filter(function (t) { return groups[t]; });
    var others = Object.keys(groups).filter(function (t) { return !SECTIONS[t]; });
    known.concat(others).forEach(function (type) {
      var section = renderSection(type, groups[type]);
      if (section) panel.appendChild(section);
    });
    if (!panel.childNodes.length) panel.style.display = 'none';
    return panel;
  }

  var pending = null;

  // Runs whenever the page changes, because the portal swaps pages without reloading
  function update() {
    var taxon = currentTaxon();
    var card = taxon && findCard();
    var panel = document.getElementById(PANEL_ID);

    if (panel && (!taxon || panel.getAttribute('data-taxon') !== taxon.key)) {
      panel.remove();
      panel = null;
    }
    if (!card) return;
    if (panel) {
      if (card.lastElementChild !== panel) card.appendChild(panel);
      return;
    }
    if (pending === taxon.key) return;
    pending = taxon.key;
    load(taxon).then(function (records) {
      if (pending === taxon.key) pending = null;
      var now = currentTaxon();
      var target = findCard();
      if (!now || now.key !== taxon.key || !target || document.getElementById(PANEL_ID)) return;
      target.appendChild(renderPanel(taxon, records));
    }).catch(function (err) {
      // "pending" stays set, so a failing request is not repeated until another taxon is opened
      console.warn('Could not load extension data from ChecklistBank', err);
    });
  }

  function start() {
    var style = el('style', '', CSS.replace(/#ID/g, '#' + PANEL_ID));
    document.head.appendChild(style);
    var timer = null;
    new MutationObserver(function () {
      if (timer) return;
      timer = setTimeout(function () { timer = null; update(); }, 100);
    }).observe(document.body, { childList: true, subtree: true });
    update();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
