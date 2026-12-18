const $ = (selector) => document.querySelector(selector);

const state = { mahasiswa: [], prodi: [] };

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

function formatIpk(value) {
  if (value === null || value === undefined || value === '') return '-';
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : '-';
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error || `Permintaan gagal (${response.status})`);
  }
  return body;
}

function renderState(tbody, colspan, message, onRetry) {
  const cell = el('td', {
    colspan,
    class: onRetry ? 'state-cell state-error' : 'state-cell',
    text: message,
  });
  if (onRetry) {
    const retry = el('button', { type: 'button', class: 'btn btn-small', text: 'Coba lagi' });
    retry.addEventListener('click', onRetry);
    cell.append(retry);
  }
  tbody.replaceChildren(el('tr', {}, cell));
}

let feedbackTimer;
function notify(message, isError = false) {
  const box = $('#feedback');
  box.textContent = message;
  box.classList.toggle('error', isError);
  box.hidden = false;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { box.hidden = true; }, 4000);
}

function showError(node, message) {
  node.textContent = message;
  node.hidden = false;
}

function hideError(node) {
  node.textContent = '';
  node.hidden = true;
}

document.querySelectorAll('dialog [data-close]').forEach((button) => {
  button.addEventListener('click', () => button.closest('dialog').close());
});

/* Mahasiswa */

const mhsBody = $('#mahasiswa-body');
const mhsCount = $('#mahasiswa-count');

function renderMahasiswa() {
  const query = $('#search-mahasiswa').value.trim().toLowerCase();
  const rows = state.mahasiswa.filter((m) =>
    !query || [m.nim, m.nama, m.nama_prodi].some((value) => String(value).toLowerCase().includes(query)),
  );

  mhsCount.textContent = `${rows.length} dari ${state.mahasiswa.length} mahasiswa`;

  if (rows.length === 0) {
    renderState(
      mhsBody,
      6,
      state.mahasiswa.length === 0
        ? 'Belum ada data mahasiswa. Tambahkan mahasiswa pertama.'
        : 'Tidak ada mahasiswa yang cocok dengan pencarian.',
    );
    return;
  }

  mhsBody.replaceChildren(...rows.map((m) => el('tr', {},
    el('td', { class: 'cell-id', text: m.nim }),
    el('td', { text: m.nama }),
    el('td', { text: m.nama_prodi }),
    el('td', { class: 'cell-num', text: m.angkatan }),
    el('td', { class: 'cell-num', text: formatIpk(m.ipk) }),
    el('td', { class: 'cell-actions' },
      el('button', {
        type: 'button', class: 'btn btn-small', 'data-action': 'edit', 'data-nim': m.nim,
        'aria-label': `Ubah IPK ${m.nama}`, text: 'Ubah IPK',
      }),
      el('button', {
        type: 'button', class: 'btn btn-small btn-danger', 'data-action': 'delete', 'data-nim': m.nim,
        'aria-label': `Hapus ${m.nama}`, text: 'Hapus',
      }),
    ),
  )));
}

async function loadMahasiswa() {
  renderState(mhsBody, 6, 'Memuat data mahasiswa...');
  try {
    state.mahasiswa = await fetchJson('/api/mahasiswa');
    renderMahasiswa();
  } catch (error) {
    mhsCount.textContent = '';
    renderState(mhsBody, 6, `Gagal memuat mahasiswa: ${error.message}`, loadMahasiswa);
  }
}

mhsBody.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const mhs = state.mahasiswa.find((m) => m.nim === button.dataset.nim);
  if (!mhs) return;
  if (button.dataset.action === 'edit') openEdit(mhs);
  else openDelete(mhs);
});

$('#search-mahasiswa').addEventListener('input', renderMahasiswa);

/* Program studi */

const prodiBody = $('#prodi-body');
const addProdi = $('#add-prodi');

async function loadProdi() {
  renderState(prodiBody, 2, 'Memuat program studi...');
  try {
    state.prodi = await fetchJson('/api/sdk/prodi');
    if (state.prodi.length === 0) {
      renderState(prodiBody, 2, 'Belum ada program studi.');
    } else {
      prodiBody.replaceChildren(...state.prodi.map((p) => el('tr', {},
        el('td', { class: 'cell-id', text: p.kode_prodi }),
        el('td', { text: p.nama_prodi }),
      )));
    }
    addProdi.replaceChildren(
      el('option', { value: '', text: 'Pilih program studi' }),
      ...state.prodi.map((p) => el('option', { value: p.kode_prodi, text: `${p.kode_prodi} - ${p.nama_prodi}` })),
    );
    addProdi.disabled = false;
  } catch (error) {
    renderState(prodiBody, 2, `Gagal memuat program studi: ${error.message}`, loadProdi);
    addProdi.replaceChildren(el('option', { value: '', text: 'Program studi gagal dimuat' }));
  }
}

/* Statistik */

const statistikBody = $('#statistik-body');

async function loadStatistik() {
  renderState(statistikBody, 4, 'Memuat statistik program studi...');
  try {
    const rows = await fetchJson('/api/statistik/prodi');
    if (rows.length === 0) {
      renderState(statistikBody, 4, 'Belum ada data statistik.');
      return;
    }
    statistikBody.replaceChildren(...rows.map((r) => el('tr', {},
      el('td', { text: r.nama_prodi }),
      el('td', { class: 'cell-num', text: Number(r.jumlah_mhs) }),
      el('td', { class: 'cell-num', text: formatIpk(r.rata_rata_ipk) }),
      el('td', { class: 'cell-num', text: formatIpk(r.ipk_tertinggi) }),
    )));
  } catch (error) {
    renderState(statistikBody, 4, `Gagal memuat statistik: ${error.message}`, loadStatistik);
  }
}

/* KRS */

const krsBody = $('#krs-body');

async function loadKrs() {
  renderState(krsBody, 7, 'Memuat data KRS...');
  try {
    const rows = await fetchJson('/api/krs');
    if (rows.length === 0) {
      renderState(krsBody, 7, 'Belum ada data KRS.');
      return;
    }
    krsBody.replaceChildren(...rows.map((r) => el('tr', {},
      el('td', { class: 'cell-id', text: r.nim }),
      el('td', { text: r.nama }),
      el('td', { text: r.nama_prodi }),
      el('td', { class: 'cell-id', text: r.kode_mk }),
      el('td', { text: r.nama_mk }),
      el('td', { class: 'cell-num', text: r.sks }),
      el('td', { class: 'cell-num', text: r.nilai }),
    )));
  } catch (error) {
    renderState(krsBody, 7, `Gagal memuat KRS: ${error.message}`, loadKrs);
  }
}

async function refreshAll() {
  await Promise.all([loadMahasiswa(), loadStatistik(), loadKrs()]);
}

/* Tambah mahasiswa */

const addDialog = $('#add-dialog');
const addForm = $('#add-form');
const addError = $('#add-error');
const addSubmit = $('#add-submit');

$('#open-add').addEventListener('click', () => {
  addForm.reset();
  hideError(addError);
  addDialog.showModal();
});

addForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideError(addError);

  const form = new FormData(addForm);
  const payload = {
    nim: String(form.get('nim')).trim(),
    nama: String(form.get('nama')).trim(),
    kode_prodi: String(form.get('kode_prodi')),
    angkatan: Number.parseInt(form.get('angkatan'), 10),
    ipk: Number.parseFloat(form.get('ipk')),
  };

  if (!payload.nim || !payload.nama) {
    showError(addError, 'NIM dan nama wajib diisi');
    return;
  }

  addSubmit.disabled = true;
  try {
    await fetchJson('/api/mahasiswa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    addDialog.close();
    notify(`Mahasiswa ${payload.nama} berhasil ditambahkan.`);
    await refreshAll();
  } catch (error) {
    showError(addError, error.message);
  } finally {
    addSubmit.disabled = false;
  }
});

/* Ubah IPK */

const editDialog = $('#edit-dialog');
const editForm = $('#edit-form');
const editError = $('#edit-error');
const editSubmit = $('#edit-submit');
let editingNim = null;

function openEdit(mhs) {
  editingNim = mhs.nim;
  editForm.reset();
  editForm.elements.ipk.value = String(mhs.ipk);
  $('#edit-context').textContent = `${mhs.nama} (${mhs.nim}), IPK saat ini ${formatIpk(mhs.ipk)}.`;
  hideError(editError);
  editDialog.showModal();
  editForm.elements.ipk.focus();
}

editForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideError(editError);

  const ipk = Number.parseFloat(editForm.elements.ipk.value);
  if (!Number.isFinite(ipk) || ipk < 0 || ipk > 4) {
    showError(editError, 'IPK harus antara 0 dan 4');
    return;
  }

  editSubmit.disabled = true;
  try {
    await fetchJson(`/api/mahasiswa/${encodeURIComponent(editingNim)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ipk }),
    });
    editDialog.close();
    notify('IPK berhasil diperbarui.');
    await refreshAll();
  } catch (error) {
    showError(editError, error.message);
  } finally {
    editSubmit.disabled = false;
  }
});

/* Hapus mahasiswa */

const deleteDialog = $('#delete-dialog');
const deleteForm = $('#delete-form');
const deleteError = $('#delete-error');
const deleteSubmit = $('#delete-submit');
let deletingNim = null;

function openDelete(mhs) {
  deletingNim = mhs.nim;
  $('#delete-context').textContent = `Hapus ${mhs.nama} (${mhs.nim})? Data ini tidak bisa dikembalikan.`;
  hideError(deleteError);
  deleteDialog.showModal();
}

deleteForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideError(deleteError);

  deleteSubmit.disabled = true;
  try {
    const body = await fetchJson(`/api/mahasiswa/${encodeURIComponent(deletingNim)}`, { method: 'DELETE' });
    deleteDialog.close();
    notify(body.message || 'Mahasiswa berhasil dihapus.');
    await refreshAll();
  } catch (error) {
    showError(deleteError, error.message);
  } finally {
    deleteSubmit.disabled = false;
  }
});

/* Init */

loadProdi();
refreshAll();
