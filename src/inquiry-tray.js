/**
 * Beton Lighting Inquiry Selection & Floating Tray System
 * Manages round blue product checkboxes across products grid & details page,
 * renders bottom-right floating inquiry pill with quick popover preview,
 * and populates contact questionnaire step 3.
 */

const INQUIRY_STORAGE_KEY = 'beton_inquiry_products';

// Presentation lives in one stylesheet, independent of page utility classes.
if (!document.querySelector('link[href="inquiry-tray.css"]')) {
    const styles = document.createElement('link');
    styles.rel = 'stylesheet'; styles.href = 'inquiry-tray.css';
    document.head.append(styles);
}

function getInquiryProducts() {
    try {
        return JSON.parse(localStorage.getItem(INQUIRY_STORAGE_KEY) || '[]');
    } catch (e) {
        return [];
    }
}

function saveInquiryProducts(products) {
    localStorage.setItem(INQUIRY_STORAGE_KEY, JSON.stringify(products));
    updateInquiryTrayUI();
}

function clearInquiryShortlist() {
    localStorage.removeItem(INQUIRY_STORAGE_KEY);
    updateInquiryTrayUI();
}
window.clearInquiryShortlist = clearInquiryShortlist;

function toggleInquiryProduct(product) {
    let list = getInquiryProducts();
    const index = list.findIndex(p => p.ref === product.ref);
    if (index > -1) {
        list.splice(index, 1);
    } else {
        list.push({
            ref: product.ref,
            name: product.name,
            cct: product.cct || '3000K Warm White',
            wattage: product.wattage || '12W'
        });
    }
    saveInquiryProducts(list);
}
window.toggleInquiryProduct = toggleInquiryProduct;

function isInquirySelected(ref) {
    const list = getInquiryProducts();
    return list.some(p => p.ref === ref);
}
window.isInquirySelected = isInquirySelected;

let _popoverOpen = false;

function toggleInquiryPopover(e) {
    if (e) e.stopPropagation();
    _popoverOpen = !_popoverOpen;
    updateInquiryTrayUI();
    document.querySelector(_popoverOpen ? '.tray-close' : '.tray-toggle')?.focus();
}
window.toggleInquiryPopover = toggleInquiryPopover;

function updateInquiryTrayUI() {
    const list = getInquiryProducts();
    let tray = document.getElementById('beton-floating-inquiry-tray');

    if (!tray) {
        tray = document.createElement('div');
        tray.id = 'beton-floating-inquiry-tray';
        document.body.appendChild(tray);
    }

    const count = list.length;
    tray.replaceChildren();
    tray.className = _popoverOpen ? 'tray-expanded' : 'tray-collapsed';
    if (!_popoverOpen) {
        const toggle = document.createElement('button');
        toggle.type = 'button'; toggle.className = 'tray-toggle';
        toggle.setAttribute('aria-label', `Open Enquiry List, ${count} products`);
        toggle.setAttribute('aria-expanded', 'false');
        toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M9 4H5v17h14V4h-4M9 3h6v4H9zM8 12h8M8 16h5"/></svg>';
        if (count) {
            const badge = document.createElement('span'); badge.className = 'tray-count';
            badge.textContent = count; toggle.append(badge);
        }
        toggle.addEventListener('click', toggleInquiryPopover);
        tray.append(toggle);
    } else {
        const heading = document.createElement('div'); heading.className = 'tray-heading';
        const title = document.createElement('h2'); title.textContent = `Enquiry List (${count})`;
        const close = document.createElement('button'); close.type = 'button';
        close.className = 'tray-close'; close.textContent = '×';
        close.setAttribute('aria-label', 'Close Enquiry List');
        close.addEventListener('click', toggleInquiryPopover);
        heading.append(title, close); tray.append(heading);
        const items = document.createElement('div'); items.className = 'tray-items';
        if (!count) {
            const empty = document.createElement('p'); empty.textContent = 'Your enquiry list is empty.'; items.append(empty);
        }
        list.forEach(item => {
            const row = document.createElement('div'); row.className = 'tray-item';
            const label = document.createElement('div');
            const ref = document.createElement('small'); ref.textContent = item.ref;
            const name = document.createElement('span'); name.textContent = item.name;
            label.append(ref, name);
            const remove = document.createElement('button'); remove.type = 'button';
            remove.className = 'tray-remove'; remove.textContent = '×';
            remove.setAttribute('aria-label', `Remove ${item.name}`);
            remove.addEventListener('click', e => { e.stopPropagation(); removeInquiryProductByRef(item.ref); });
            row.append(label, remove); items.append(row);
        });
        tray.append(items);
        const links = document.createElement('div'); links.className = 'tray-links';
        const browse = document.createElement('a'); browse.href = 'products.html'; browse.textContent = 'Add products'; links.append(browse);
        if (count) {
            const enquiry = document.createElement('a'); enquiry.className = 'tray-enquire'; enquiry.href = 'contact.html#step-3'; enquiry.textContent = 'Send enquiry'; links.append(enquiry);
            const clear = document.createElement('button'); clear.type = 'button'; clear.className = 'tray-clear'; clear.textContent = 'Clear list'; clear.addEventListener('click', clearInquiryShortlist); links.append(clear);
        }
        tray.append(links);
    }

    // Update circular checkboxes on page to use SOLID BRAND BLUE when checked
    document.querySelectorAll('.inquiry-checkbox').forEach(cb => {
        const ref = cb.dataset.productRef;
        if (ref) {
            cb.checked = isInquirySelected(ref);
        }
    });

    // Update Product Details CTA button if present
    const ctaAddBtn = document.getElementById('cta-add-to-inquiry');
    const detailsCb = document.getElementById('details-inquiry-checkbox');
    if (ctaAddBtn && detailsCb && detailsCb.dataset.productRef) {
        const activeRef = detailsCb.dataset.productRef;
        const isSelected = isInquirySelected(activeRef);

        if (isSelected) {
            ctaAddBtn.className = 'w-full flex items-center justify-center gap-3 bg-[#134095] text-white py-4 text-xs uppercase tracking-[0.25em] font-bold hover:bg-[#0f3278] transition-all rounded-lg border-2 border-[#134095] shadow-md';
            ctaAddBtn.innerHTML = `
                <iconify-icon icon="heroicons:check-20-solid" class="text-lg text-white"></iconify-icon>
                <span>REMOVE FROM QUOTE</span>
            `;
        } else {
            ctaAddBtn.className = 'w-full flex items-center justify-center gap-3 bg-white text-[#134095] py-4 text-xs uppercase tracking-[0.25em] font-bold hover:bg-[#134095]/5 transition-all rounded-lg border-2 border-[#134095]';
            ctaAddBtn.innerHTML = `
                <iconify-icon icon="heroicons:plus-20-solid" class="text-lg text-[#134095]"></iconify-icon>
                <span>ADD TO QUOTE</span>
            `;
        }
    }

    // Populate Contact Page Step 3 if present
    const contactListContainer = document.getElementById('selected-inquiry-products-list');
    if (contactListContainer) {
        if (list.length === 0) {
            contactListContainer.innerHTML = '<p class="text-xs text-gray-500 italic">No products selected for inquiry. Browse products to add.</p>';
        } else {
            contactListContainer.innerHTML = '';
            list.forEach((item) => {
                const div = document.createElement('div');
                div.className = 'p-4 border border-[#134095]/15 rounded-lg bg-[#F5F7FA] flex flex-col md:flex-row justify-between items-start md:items-center gap-4';
                div.innerHTML = `
                    <div>
                        <span class="text-[9px] font-mono text-[#EF7F1A] tracking-widest uppercase block font-bold">${item.ref}</span>
                        <h4 class="text-sm font-bold text-[#134095]">${item.name}</h4>
                    </div>
                    <div class="flex gap-3 items-center">
                        <select class="text-xs border border-gray-300 rounded px-2.5 py-1 bg-white" onchange="updateProductSpec('${item.ref}', 'cct', this.value)">
                            <option value="3000K Warm White" ${item.cct.includes('3000')||!item.cct?'selected':''}>3000K Warm White</option>
                            <option value="4000K Neutral White" ${item.cct.includes('4000')?'selected':''}>4000K Neutral White</option>
                            <option value="5000K Daylight" ${item.cct.includes('5000')?'selected':''}>5000K Daylight</option>
                            <option value="6500K Cool White" ${item.cct.includes('6500')?'selected':''}>6500K Cool White</option>
                        </select>
                        <select class="text-xs border border-gray-300 rounded px-2.5 py-1 bg-white" onchange="updateProductSpec('${item.ref}', 'wattage', this.value)">
                            <option value="7W" ${item.wattage==='7W'?'selected':''}>7W</option>
                            <option value="12W" ${item.wattage==='12W'?'selected':''}>12W</option>
                            <option value="18W" ${item.wattage==='18W'?'selected':''}>18W</option>
                            <option value="24W" ${item.wattage==='24W'?'selected':''}>24W</option>
                        </select>
                        <button type="button" class="text-gray-400 hover:text-red-500 p-1.5 rounded transition-colors" onclick="removeInquiryProductByRef('${item.ref}')" title="Remove item">
                            <iconify-icon icon="heroicons:x-mark-20-solid" class="text-base block"></iconify-icon>
                        </button>
                    </div>
                `;
                contactListContainer.appendChild(div);
            });
        }
    }
}
window.updateInquiryTrayUI = updateInquiryTrayUI;

function updateProductSpec(ref, key, val) {
    let list = getInquiryProducts();
    const item = list.find(p => p.ref === ref);
    if (item) {
        item[key] = val;
        saveInquiryProducts(list);
    }
}
window.updateProductSpec = updateProductSpec;

function removeInquiryProductByRef(ref) {
    let list = getInquiryProducts().filter(p => p.ref !== ref);
    saveInquiryProducts(list);
}
window.removeInquiryProductByRef = removeInquiryProductByRef;

// Global click listener to close popover when clicking outside
document.addEventListener('DOMContentLoaded', () => {
    updateInquiryTrayUI();

    document.addEventListener('click', e => {
        const tray = document.getElementById('beton-floating-inquiry-tray');
        if (tray && !tray.contains(e.target) && _popoverOpen) {
            _popoverOpen = false;
            updateInquiryTrayUI();
        }
    });
});


document.addEventListener('keydown', event => { if (event.key === 'Escape' && _popoverOpen) toggleInquiryPopover(); });
