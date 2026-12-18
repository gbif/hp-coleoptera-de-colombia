---
layout: documentation
sideNavigation: sidenav.taxonomy
title: Explorar
permalink: /taxonomy/browse
description: Explorar la lista de Coleoptera de Colombia
klass: fullwidth
lang-ref: species-browse
---


Tendriamos que crear un proyecto con todas las listas de todas las especies para que fuera como la que tienen en https://www.legumedata.org/taxonomy/browse 
You can download the latest version of the WCVP-Fabaceae list in .txt (with DarwinCore fields) from the [Catalogue of Life ChecklistBank](https://data.catalogueoflife.org/dataset/2304/about) and in Word format [here](/media/WCVP_Fabaceae_checklist_May_2022.docx).

Info para los proyectos: https://docs.gbif.org/course-checklistbank-project/en/creating-a-new-project.html

Los listados de ColeopCol están todos juntos bajo el publicadore en CoL: https://www.checklistbank.org/dataset/315192/publisher/2c39be5c-c11e-46d0-bcb4-552f2072d19f

<!--react and gbif component-->
<script src="https://unpkg.com/react@16/umd/react.production.min.js"></script>
<script src="https://unpkg.com/react-dom@16/umd/react-dom.production.min.js"></script>

<script src="https://cdn.jsdelivr.net/gh/CatalogueOfLife/portal-components@{{site.col.version}}/umd/col-browser.min.js" ></script>

<div id="tree"></div>

<script>
'use strict';
const e = React.createElement;
class Tree extends React.Component {

    render() {

      return e(
        ColBrowser.Tree,
        { 
          catalogueKey: '{{site.col.catalogueKey}}',
          pathToTree: '/taxonomy/browse',
          pathToSearch: '/taxonomy/search',
          pathToTaxon: '/taxonomy/taxon?id=', // IDs go in ?id= because they contain / and ?
          defaultTaxonKey: '{{site.col.defaultTaxonKey}}',
          citation: 'top'
        }
      );
    }
  }

const domContainer = document.querySelector('#tree');
ReactDOM.render(e(Tree), domContainer);
</script>
