---
layout: documentation
sideNavigation: sidenav.taxonomy
title: Taxon
permalink: /taxonomy/taxon
---

<!--react and gbif component-->
<script src="https://unpkg.com/react@16/umd/react.production.min.js"></script>
<script src="https://unpkg.com/react-dom@16/umd/react-dom.production.min.js"></script>

<!-- Workaround: our taxon IDs contain "/" and "?" (e.g. organismnames.com/details.htm?lsid=3779582).
     They are passed as /taxonomy/taxon?id=... and encoded here, before the taxon component loads and reads the address. -->
<script>
  (function () {
    var base = '/taxonomy/taxon';
    var marker = '?id=';
    var loc = window.location;
    var id = null;
    if (loc.pathname.indexOf(base + '/') === 0 && loc.pathname.length > base.length + 1) {
      // old-style link: /taxonomy/taxon/<id>
      id = loc.pathname.substring(base.length + 1) + loc.search;
    } else if (loc.search.indexOf(marker) === 0) {
      id = loc.search.substring(marker.length);
    }
    if (id !== null) {
      try { id = decodeURIComponent(id); } catch (err) {}
      window.colTaxonId = id;
      var wanted = base + marker + encodeURIComponent(id);
      if (loc.pathname + loc.search !== wanted) {
        window.history.replaceState(null, '', wanted);
      }
    }
  })();
</script>

<script src="https://cdn.jsdelivr.net/gh/CatalogueOfLife/portal-components@{{site.col.version}}/umd/col-browser.min.js" ></script>

<div id="taxon"></div>
<div id="extraInfo"></div>
<div id="gbifTaxonLinks"></div>

<script>
'use strict';
const e = React.createElement;
class Taxon extends React.Component {

    render() {

      return e(
        ColBrowser.Taxon,
        { 
          catalogueKey: '{{site.col.catalogueKey}}',
          pathToTree: '/taxonomy/browse',
          pathToSearch: '/taxonomy/search',
          pathToTaxon: '/taxonomy/taxon?id=', // IDs go in ?id= because they contain / and ?
          pathToDataset: '/sourcedatasets/',
          pageTitleTemplate: 'Coleoptera de Colombia | __taxon__',
          citation: 'top'
        }
      );
    }
  }

const domContainer = document.querySelector('#taxon');
ReactDOM.render(e(Taxon), domContainer);
</script>

<!-- Extra information from the checklist's extensions (references, distribution, species profile, types...),
     read from the verbatim records in ChecklistBank, like the "Verbatim" tab there. -->
<style>
  #extraInfo { margin: 2rem 0; }
  #extraInfo h3 { font-size: 1.25rem; font-weight: 600; margin: 1.5rem 0 0.75rem; }
  #extraInfo .extra-record { border: 1px solid #e8e8e8; border-radius: 4px; padding: 0.5rem 1rem; margin-bottom: 0.75rem; }
  #extraInfo table { width: 100%; border-collapse: collapse; }
  #extraInfo td { padding: 0.35rem 0.5rem; vertical-align: top; border-bottom: 1px solid #f0f0f0; }
  #extraInfo tr:last-child td { border-bottom: none; }
  #extraInfo td.extra-term { width: 30%; color: #666; white-space: nowrap; }
  #extraInfo a { word-break: break-all; }
</style>
<script>
  (function () {
    var api = 'https://api.checklistbank.org/dataset/{{site.col.catalogueKey}}';
    var taxonId = window.colTaxonId;
    var container = document.getElementById('extraInfo');
    if (!taxonId || !container) return;

    // Section titles; any other extension is shown with its own name
    var sectionTitles = {
      'gbif:Reference': 'Referencias',
      'gbif:Distribution': 'Distribución',
      'gbif:SpeciesProfile': 'Perfil de la especie',
      'gbif:TypesAndSpecimen': 'Tipos y especímenes',
      'gbif:VernacularName': 'Nombres comunes',
      'gbif:Description': 'Descripciones',
      'gbif:Multimedia': 'Multimedia',
      'gbif:Image': 'Imágenes',
      'gbif:Identifier': 'Identificadores'
    };
    // Columns that only link the row to the taxon, not worth showing
    var hiddenTerms = ['dwca:ID', 'dwc:taxonID', 'dwc:coreID'];

    function escapeHtml(text) {
      return String(text).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function linkify(text) {
      return escapeHtml(text).replace(/https?:\/\/[^\s<]+[^\s<.,;:)\]]/g, function (url) {
        return '<a href="' + url + '" target="_blank" rel="noopener">' + url + '</a>';
      });
    }
    function termLabel(term) {
      var name = term.indexOf(':') > -1 ? term.split(':')[1] : term;
      name = name.replace(/([a-z])([A-Z])/g, '$1 $2');
      return name.charAt(0).toUpperCase() + name.slice(1);
    }
    function getJson(url) {
      return fetch(url).then(function (res) {
        if (!res.ok) throw new Error(res.status + ' ' + url);
        return res.json();
      });
    }

    // 1. the taxon -> its verbatim record -> the ID the extensions point to
    getJson(api + '/taxon/' + encodeURIComponent(taxonId))
      .then(function (taxon) {
        if (taxon.verbatimKey === undefined || taxon.verbatimKey === null) return taxonId;
        return getJson(api + '/verbatim/' + taxon.verbatimKey).then(function (record) {
          return (record.terms && record.terms['dwca:ID']) || taxonId;
        });
      })
      .catch(function () { return taxonId; })
      // 2. every extension row that points to that ID
      .then(function (coreId) {
        var types = Object.keys(sectionTitles).map(function (t) { return 'type=' + encodeURIComponent(t); });
        var url = api + '/verbatim?' + types.join('&') + '&' + encodeURIComponent('dwca:ID') + '=' +
          encodeURIComponent(coreId) + '&termOp=OR&limit=1000';
        return getJson(url);
      })
      // 3. show them grouped by extension
      .then(function (page) {
        var records = (page && page.result) || [];
        var groups = {};
        records.forEach(function (r) {
          if (!r.type || r.type === 'dwc:Taxon') return;
          (groups[r.type] = groups[r.type] || []).push(r);
        });
        var html = '';
        Object.keys(groups).forEach(function (type) {
          html += '<h3>' + escapeHtml(sectionTitles[type] || termLabel(type)) + '</h3>';
          groups[type].forEach(function (r) {
            var rows = Object.keys(r.terms || {})
              .filter(function (term) { return hiddenTerms.indexOf(term) === -1 && r.terms[term] !== ''; })
              .map(function (term) {
                return '<tr><td class="extra-term">' + escapeHtml(termLabel(term)) + '</td><td>' + linkify(r.terms[term]) + '</td></tr>';
              }).join('');
            if (rows) html += '<div class="extra-record"><table>' + rows + '</table></div>';
          });
        });
        container.innerHTML = html;
      })
      .catch(function (err) { console.warn('Could not load extension data', err); });
  })();
</script>

<script>
  const taxonUrl = `//api.gbif.org/v1/species?datasetKey={{site.col.gbifDatasetKey}}&sourceId=${encodeURIComponent(window.colTaxonId || '')}`;
  fetch(taxonUrl)
      .then(function (response) {
        return response.json();
      })
      .then(function (jsonResponse) {
        console.log(jsonResponse);
        if (jsonResponse.results[0] && jsonResponse.results[0].nubKey) {
          var el = document.getElementById('gbifTaxonLinks');
          var link = `/occurrence/search?taxonKey=${jsonResponse.results[0].nubKey}`;
          el.innerHTML = `<a class="button is-primary" href="${link}">{{site.data.translations.searchOccurrences.en}}</a>`;
        }
      })
      .catch(function(err) {

      });
</script>
