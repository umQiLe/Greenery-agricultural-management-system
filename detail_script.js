(() => {
  const status = document.querySelector('#marketStatus');
  const dialog = document.querySelector('#offerDialog');
  const form = document.querySelector('#offerForm');
  const error = document.querySelector('#offerError');
  const money = new Intl.NumberFormat('en-MY', {style: 'currency', currency: 'MYR'});
  const id = new URLSearchParams(location.search).get('id') ?? 'carrot';

  function showProduct(product) {
    const key = 'market.offers.' + product.id;
    let side;
    document.title = product.name + ' · Farm Hub · Greenery';
    document.querySelector('h1').textContent = product.name;
    document.querySelector('#origin').textContent = product.location;
    document.querySelector('#price').textContent = product.price;
    document.querySelector('.product-hero img').src = product.image;
    document.querySelector('#product').hidden = false;
    status.hidden = true;

    function offers() {
      const data = Greenery.get(key, []);
      return Array.isArray(data) ? data.filter(offer => offer && Number.isFinite(offer.price)) : [];
    }

    function render() {
      const entries = offers();
      for (const type of ['buy', 'sell']) {
        const container = document.getElementById(type + 'Details');
        container.replaceChildren();
        for (const offer of entries.filter(entry => entry.side === type)) {
          const card = document.createElement('article');
          const title = document.createElement('strong');
          title.textContent = money.format(offer.price) + ' per kg';
          card.append(title);
          for (const value of [offer.name, offer.contact, offer.location, new Date(offer.date).toLocaleString()]) {
            if (!value) continue;
            const line = document.createElement('p');
            line.textContent = value;
            card.append(line);
          }
          const remove = document.createElement('button');
          remove.className = 'btn secondary';
          remove.textContent = 'Remove offer';
          remove.onclick = () => {
            if (!confirm('Remove this offer for ' + product.name + '?')) return;
            if (Greenery.set(key, offers().filter(entry => entry.date !== offer.date))) {
              render();
              document.getElementById(type + 'Button').focus();
              Greenery.notify('Offer removed.');
            }
          };
          card.append(remove);
          container.append(card);
        }
        if (!container.childElementCount) {
          const empty = document.createElement('p');
          empty.className = 'muted';
          empty.textContent = 'No ' + type + ' offers yet.';
          container.append(empty);
        }
      }
    }

    for (const type of ['buy', 'sell']) {
      document.getElementById(type + 'Button').onclick = () => {
        form.reset();
        side = type;
        document.querySelector('#offerTitle').textContent = (type === 'buy' ? 'Buy ' : 'Sell ') + product.name;
        form.elements.namedItem('name').value = Greenery.name();
        document.querySelector('#offerLocation').hidden = type !== 'sell';
        form.elements.location.required = type === 'sell';
        error.textContent = '';
        dialog.showModal();
      };
    }
    document.querySelector('#cancelOffer').onclick = () => dialog.close();
    form.onsubmit = event => {
      event.preventDefault();
      const data = new FormData(form);
      const offer = {
        side, name: data.get('name').trim(), price: Number(data.get('price')),
        contact: data.get('contact'), location: data.get('location').trim(), date: Date.now()
      };
      if (!Greenery.set(key, [offer, ...offers()])) {
        error.textContent = 'Unable to save. Check your browser storage and try again.';
        return;
      }
      dialog.close();
      render();
      Greenery.notify('Offer saved on this device.');
    };
    render();
    window.addEventListener('pageshow', event => { if (event.persisted) render(); });
    window.addEventListener('storage', render);
  }

  fetch('data.json').then(response => {
    if (!response.ok) throw new Error();
    return response.json();
  }).then(products => {
    const product = products.find(item => item.id === id);
    if (product) showProduct(product);
    else status.textContent = 'Product not found. Choose a product in Farm Hub.';
  }).catch(() => {
    status.textContent = 'Could not load this product. Refresh to try again.';
  });
})();
