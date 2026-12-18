(() => {
  'use strict';
  const schemas = {
    product: [
      ['name', 'Product name', true], ['category', 'Category'], ['tagline', 'Advertising tagline'],
      ['summary', 'Product introduction', false, true], ['specifications', 'Verified specifications', false, true],
      ['applications', 'Suitable applications', false, true]
    ],
    application: [
      ['name', 'Application name', true], ['objective', 'Design objective', false, true],
      ['productTypes', 'Recommended product types', false, true],
      ['considerations', 'Technical considerations', false, true]
    ],
    project: [
      ['name', 'Project name', true], ['location', 'Location'], ['application', 'Application'],
      ['approach', 'Design approach', false, true], ['products', 'Products used', false, true],
      ['outcome', 'Outcome', false, true]
    ],
    resource: [
      ['name', 'Document title', true], ['resourceType', 'Type of document'],
      ['summary', 'Short introduction', false, true], ['notes', 'Additional notes', false, true]
    ]
  };
  const guidance = {
    product: 'Write a concise product introduction and a memorable advertising tagline. Describe only the supplied lighting product. Include specifications only when supplied and verified.',
    application: 'Write clear guidance for a lighting application. Explain the design objective, suitable product types and technical considerations in plain language.',
    project: 'Write a factual architectural lighting case study. Use only supplied project details, location, products and outcomes. Do not invent clients or results.',
    resource: 'Write a short document introduction. Use the supplied document title and type, such as catalogue, datasheet or price list. Do not invent document contents.'
  };
  const $ = id => document.getElementById(id);
  const form = $('editor-form');
  const typeSelect = $('content-type');
  let type = 'product';
  let editingId = null;
  let attachments = [];
  let drafts = [];
  let database;
  let urls = [];
  let dirty = false;

  function message(text) { $('message').textContent = text; }
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function releaseUrls() { urls.forEach(url => URL.revokeObjectURL(url)); urls = []; }
  function fileUrl(file) { const url = URL.createObjectURL(file); urls.push(url); return url; }
  function promptText() {
    const example = Object.fromEntries(schemas[type].map(([key]) => [key, '']));
    $('prompt').value = [
      'You are helping Beton Lighting prepare website content.', guidance[type],
      'Use the rough notes and any photos I attach. Write in clear, professional English. Do not guess specifications, certifications, clients or performance. Leave unknown fields empty.',
      'Return only a JSON object with these exact keys. Use plain text for each value, without Markdown or code fences.',
      JSON.stringify(example, null, 2), 'Rough notes:', $('raw-notes').value || '[Add your notes here or in ChatGPT.]'
    ].join('\n\n');
  }
  function renderFields(values = {}) {
    $('fields').replaceChildren();
    $('form-title').textContent = type[0].toUpperCase() + type.slice(1) + ' details';
    schemas[type].forEach(([key, label, required, multiline]) => {
      const caption = element('label', label + (required ? ' *' : ''));
      caption.htmlFor = 'field-' + key;
      const input = element(key === 'resourceType' ? 'select' : multiline ? 'textarea' : 'input');
      input.id = 'field-' + key;
      input.name = key;
      if (multiline) input.rows = 4;
      input.required = Boolean(required);
      if (key === 'resourceType') {
        const choices = ['', 'Catalogue', 'Datasheet', 'Price list', 'Other'];
        if (values[key] && !choices.includes(values[key])) choices.push(values[key]);
        choices.forEach(value => {
          const option = element('option', value || 'Choose a document type');
          option.value = value; input.append(option);
        });
      }
      input.value = typeof values[key] === 'string' ? values[key] : '';
      $('fields').append(caption, input);
    });
  }
  function valuesFromForm() {
    return Object.fromEntries(schemas[type].map(([key]) => [key, $('field-' + key).value.trim()]));
  }
  function renderFiles() {
    releaseUrls();
    $('file-list').replaceChildren();
    attachments.forEach((file, index) => {
      const row = element('div', undefined, 'file-row');
      if (file.type.startsWith('image/')) {
        const img = element('img'); img.src = fileUrl(file); img.alt = '';
        row.append(img);
      }
      row.append(element('span', file.name));
      const remove = element('button', 'Remove', 'secondary');
      remove.type = 'button';
      remove.onclick = () => { attachments.splice(index, 1); dirty = true; hidePreview(); renderFiles(); };
      row.append(remove); $('file-list').append(row);
    });
  }
  function hidePreview() { $('preview-panel').hidden = true; $('preview-content').replaceChildren(); }
  function reset(nextType = type) {
    type = nextType; typeSelect.value = type; editingId = null; attachments = []; dirty = false;
    $('attachments').value = ''; $('ai-output').value = ''; $('raw-notes').value = '';
    renderFields(); renderFiles(); promptText(); hidePreview();
  }
  function id() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2); }
  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('beton-content-drafts', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('workspace');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  function readDrafts() {
    return new Promise((resolve, reject) => {
      const request = database.transaction('workspace').objectStore('workspace').get('drafts');
      request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
      request.onerror = () => reject(request.error);
    });
  }
  function persist(next) {
    if (!database) return Promise.reject(new Error('Local storage is unavailable.'));
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('workspace', 'readwrite');
      transaction.objectStore('workspace').put(next, 'drafts');
      transaction.oncomplete = () => { drafts = next; renderDrafts(); resolve(); };
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('Save stopped.'));
    });
  }
  function renderDrafts() {
    const list = $('draft-list'); list.replaceChildren();
    if (!drafts.length) { list.append(element('p', 'No saved drafts yet.')); return; }
    drafts.forEach(draft => {
      const row = element('div', undefined, 'draft-row');
      row.append(element('strong', draft.values.name + ' · ' + draft.type));
      const edit = element('button', 'Edit', 'secondary'); edit.type = 'button';
      edit.onclick = () => {
        if (dirty && !confirm('Discard unsaved changes and open this draft?')) return;
        reset(draft.type); editingId = draft.id; attachments = draft.files || [];
        renderFields(draft.values); renderFiles(); message('Draft opened.'); form.scrollIntoView({ block: 'start' });
      };
      const remove = element('button', 'Remove', 'secondary'); remove.type = 'button';
      remove.onclick = async () => {
        if (!confirm('Remove this saved draft from this device?')) return;
        try { await persist(drafts.filter(item => item.id !== draft.id)); if (editingId === draft.id) reset(); message('Draft removed.'); }
        catch { message('Could not remove the draft.'); }
      };
      row.append(edit, remove); list.append(row);
    });
  }
  typeSelect.onchange = () => {
    const next = typeSelect.value;
    if (dirty && !confirm('Discard unsaved changes and switch content type?')) { typeSelect.value = type; return; }
    reset(next); message('');
  };
  $('raw-notes').oninput = promptText;
  form.addEventListener('input', () => { dirty = true; hidePreview(); });
  $('copy-prompt').onclick = async () => {
    try { await navigator.clipboard.writeText($('prompt').value); message('Prompt copied.'); }
    catch { $('prompt').focus(); $('prompt').select(); message('Prompt selected. Copy it to ChatGPT.'); }
  };
  $('apply-output').onclick = () => {
    try {
      const raw = $('ai-output').value.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
      const result = JSON.parse(raw);
      if (!result || Array.isArray(result) || typeof result !== 'object') throw new Error();
      if (!schemas[type].some(([key]) => typeof result[key] === 'string')) throw new Error();
      if (dirty && !confirm('Replace the current form text with this response?')) return;
      renderFields(result); dirty = true; hidePreview(); message('Form filled. Review the text before saving.');
    } catch { message('Could not read the response. Paste the complete JSON object from ChatGPT.'); }
  };
  $('attachments').onchange = event => {
    const files = Array.from(event.target.files).filter(file => file.type.startsWith('image/') || file.type === 'application/pdf');
    attachments.push(...files); event.target.value = ''; dirty = true; hidePreview(); renderFiles();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const values = valuesFromForm();
    if (!values.name) { message('Enter a name or title first.'); return; }
    const draft = { id: editingId || id(), type, values, files: attachments.slice(), updated: new Date().toISOString() };
    const next = [...drafts.filter(item => item.id !== draft.id), draft];
    try { await persist(next); editingId = draft.id; dirty = false; message('Draft saved on this device.'); }
    catch { message('Could not save locally. Export a copy or free device storage.'); }
  };
  $('preview-draft').onclick = () => {
    releaseUrls(); renderFiles();
    const area = $('preview-content'); area.replaceChildren();
    const values = valuesFromForm();
    area.append(element('h3', values.name || 'Untitled draft'));
    schemas[type].slice(1).forEach(([key, label]) => {
      if (!values[key]) return;
      area.append(element('strong', label), element('p', values[key]));
    });
    attachments.forEach(file => {
      if (file.type.startsWith('image/')) {
        const img = element('img', undefined, 'preview-image'); img.src = fileUrl(file); img.alt = file.name; area.append(img);
      } else area.append(element('p', 'PDF · ' + file.name));
    });
    $('preview-panel').hidden = false; $('preview-panel').scrollIntoView({ block: 'start' });
  };
  $('new-draft').onclick = () => {
    if (dirty && !confirm('Discard unsaved changes?')) return;
    reset(); message('New draft ready.');
  };
  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file);
    });
  }
  function download(data, name) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const link = element('a'); link.href = url; link.download = name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $('export-drafts').onclick = async () => {
    try {
      const exported = await Promise.all(drafts.map(async draft => ({ ...draft, files: await Promise.all((draft.files || []).map(async file => ({ name: file.name, type: file.type, data: await readFile(file) }))) })));
      download({ version: 1, drafts: exported }, 'beton-content-drafts.json'); message('Draft export prepared.');
    } catch { message('Could not export drafts.'); }
  };
  $('import-drafts').onchange = async event => {
    const file = event.target.files[0]; event.target.value = ''; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.version !== 1 || !Array.isArray(data.drafts)) throw new Error();
      const imported = [];
      for (const item of data.drafts) {
        if (!Object.hasOwn(schemas, item.type) || !item.values || typeof item.values.name !== 'string' || !item.values.name.trim()) throw new Error();
        const values = Object.fromEntries(schemas[item.type].map(([key]) => [key, typeof item.values[key] === 'string' ? item.values[key] : '']));
        const files = [];
        for (const attachment of item.files || []) {
          if (typeof attachment.data !== 'string' || !/^data:(image\/[^;,]+|application\/pdf);base64,/.test(attachment.data)) throw new Error();
          const blob = await (await fetch(attachment.data)).blob();
          files.push(new File([blob], attachment.name || 'attachment', { type: blob.type }));
        }
        imported.push({ id: id(), type: item.type, values, files, updated: new Date().toISOString() });
      }
      await persist([...drafts, ...imported]); message('Drafts imported as new copies.');
    } catch { message('Could not import that file. Choose a Beton draft export.'); }
  };
  reset();
  openDatabase().then(db => { database = db; return readDrafts(); }).then(saved => { drafts = saved; renderDrafts(); })
    .catch(() => { renderDrafts(); message('Local storage is unavailable in this browser.'); });
})();
