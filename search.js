(() => {
  const search = document.querySelector('#searchInput');
  const filters = document.querySelector('#filters');
  const container = document.querySelector('#itemContainer');
  const status = document.querySelector('#results');
  const template = document.querySelector('#produceCard');
  const key = 'market.saved';
  let filter = 'all';
  let products = [];

  function savedProducts() {
    const ids = Greenery.get(key, []);
    return new Set(Array.isArray(ids) ? ids : []);
  }

  function showProducts() {
    const query = search.value.trim().toLowerCase();
    const saved = savedProducts();
    const matches = products.filter(product => {
      const inGroup = filter === 'saved' ? saved.has(product.id)
        : filter === 'all' || product.tag.split(',').includes(filter);
      return inGroup && [product.name, product.location, product.tag]
        .some(value => value.toLowerCase().includes(query));
    });
    container.replaceChildren();
    status.textContent = matches.length ? `${matches.length} product${matches.length === 1 ? '' : 's'}`
      : filter === 'saved' && !saved.size ? 'No saved products yet. Use the bookmark on a product to save it.'
      : 'No matching produce. Try another location or filter.';

    for (const product of matches) {
      const card = template.content.firstElementChild.cloneNode(true);
      card.querySelector('a').href = 'hubdetail.html?id=' + encodeURIComponent(product.id);
      card.querySelector('img').src = product.image;
      card.querySelector('h2').textContent = product.name;
      card.querySelector('p').textContent = product.location;
      card.querySelector('strong').textContent = product.price;
      for (const tag of product.tag.split(',').filter(Boolean)) {
        const badge = document.createElement('span');
        badge.textContent = tag === 'sales' ? 'On sale' : 'New';
        badge.className = tag;
        card.querySelector('.market-tags').append(badge);
      }
      const bookmark = card.querySelector('button');
      bookmark.setAttribute('aria-label', 'Save ' + product.name);
      bookmark.setAttribute('aria-pressed', saved.has(product.id));
      bookmark.addEventListener('click', () => {
        const ids = savedProducts();
        if (!ids.delete(product.id)) ids.add(product.id);
        if (!Greenery.set(key, [...ids])) return;
        bookmark.setAttribute('aria-pressed', ids.has(product.id));
        if (filter === 'saved') {
          showProducts();
          filters.querySelector('[value=saved]').focus();
        }
      });
      container.append(card);
    }
  }

  fetch('data.json').then(response => {
    if (!response.ok) throw new Error();
    return response.json();
  }).then(data => {
    products = data;
    showProducts();
    search.addEventListener('input', showProducts);
    filters.addEventListener('click', event => {
      if (!event.target.matches('button')) return;
      filter = event.target.value;
      for (const button of filters.children) button.setAttribute('aria-pressed', button.value === filter);
      showProducts();
    });
    window.addEventListener('pageshow', event => { if (event.persisted) showProducts(); });
    window.addEventListener('storage', event => {
      if (!event.key || event.key.endsWith(key)) showProducts();
    });
  }).catch(() => {
    status.textContent = 'Could not load produce. Refresh the page to try again.';
  });
})();
