(async () => {
  await Greenery.ready;
  const member = Greenery.member;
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
    const submit = form.querySelector('[type=submit]');
    const offerStatus = document.querySelector('#offerStatus');
    if (member) {
      document.querySelector('#offerMode').textContent = 'All signed-in members can see these offers and contact details.';
      document.querySelector('#phoneLabel').textContent = 'Contact phone number';
      document.querySelector('#publishNotice').hidden = false;
      submit.textContent = 'Publish offer';
    }

    function offers() {
      const data = Greenery.get(key, []);
      return Array.isArray(data) ? data.filter(offer => offer && Number.isFinite(offer.price)) : [];
    }

    let request = 0;
    async function refresh() {
      if (!member) return render(offers());
      const current = ++request;
      offerStatus.textContent = 'Loading offers…';
      offerStatus.hidden = false;
      try {
        const result = await Greenery.api('/offers?product=' + encodeURIComponent(product.id));
        if (current !== request) return;
        render(result.offers);
        offerStatus.hidden = true;
      } catch (err) {
        if (current !== request) return;
        offerStatus.textContent = 'Unable to refresh offers. ' + err.message;
      }
    }

    function render(entries) {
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
          remove.onclick = async () => {
            if (!confirm('Remove this offer for ' + product.name + '?')) return;
            remove.disabled = true;
            try {
              if (member) {
                await Greenery.api('/offers', {action: 'delete', product: product.id, id: offer.id});
              } else if (!Greenery.set(key, offers().filter(entry => entry.date !== offer.date))) {
                return;
              }
              card.remove();
              await refresh();
              document.getElementById(type + 'Button').focus();
              Greenery.notify('Offer removed.');
            } catch (err) {
              Greenery.notify(err.message);
            } finally {
              remove.disabled = false;
            }
          };
          if (!member || offer.mine || member.admin) card.append(remove);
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
        form.elements.namedItem('name').value = member?.name || Greenery.name();
        document.querySelector('#offerLocation').hidden = type !== 'sell';
        form.elements.location.required = type === 'sell';
        error.textContent = '';
        dialog.showModal();
      };
    }
    document.querySelector('#cancelOffer').onclick = () => dialog.close();
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const data = new FormData(form);
      const offer = {
        side, name: data.get('name').trim(), price: Number(data.get('price')),
        contact: data.get('contact'), location: side === 'sell' ? data.get('location').trim() : ''
      };
      error.textContent = '';
      submit.disabled = true;
      document.querySelector('#cancelOffer').disabled = true;
      try {
        if (member) {
          await Greenery.api('/offers', {product: product.id, action: 'add', ...offer});
        } else if (!Greenery.set(key, [{...offer, date: Date.now()}, ...offers()])) {
          error.textContent = 'Unable to save. Check your browser storage and try again.';
          return;
        }
        dialog.close();
        Greenery.notify(member ? 'Offer published.' : 'Offer saved on this device.');
        refresh();
      } catch (err) {
        error.textContent = err.message;
      } finally {
        submit.disabled = false;
        document.querySelector('#cancelOffer').disabled = false;
      }
    };
    dialog.oncancel = event => { if (submit.disabled) event.preventDefault(); };
    refresh();
    window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
    if (!member) window.addEventListener('storage', refresh);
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
})().catch(error => { document.querySelector('#marketStatus').textContent = error.message; });
