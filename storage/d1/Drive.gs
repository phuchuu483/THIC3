// Private standalone Google Apps Script. Run installLumi once as the owner.
const origin = '__ORIGIN__';
const pull = '__PULL__';
const parentId = '__FOLDER__';
const pattern = /^im-db-\d{8}T\d{9}Z-(6h|day|month|manual)\.lumi$/;

function requestLumi(path, payload) {
  const options = {headers: {Authorization: 'Bearer ' + pull}, followRedirects: false, muteHttpExceptions: true};
  if (payload !== undefined) {
    options.method = 'post';
    options.payload = payload;
    options.contentType = 'text/plain';
  }
  const result = UrlFetchApp.fetch(origin + path, options);
  if (result.getResponseCode() !== 200) throw Error('Lumi HTTP ' + result.getResponseCode());
  return result;
}
function digestLumi(blob) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, blob.getBytes())
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}
function folderLumi() {
  const parent = DriveApp.getFolderById(parentId);
  if (parent.getName() !== 'Lumi' || parent.isTrashed()) throw Error('Check Lumi folder');
  const folders = parent.getFoldersByName('LumiD1-v1');
  const folder = folders.hasNext() ? folders.next() : parent.createFolder('LumiD1-v1');
  if (folders.hasNext() || folder.getSharingAccess() !== DriveApp.Access.PRIVATE) throw Error('Check private folder');
  return folder;
}
function installLumi() {
  syncLumi();
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'syncLumi')) {
    ScriptApp.newTrigger('syncLumi').timeBased().everyMinutes(15).create();
  }
}
function syncLumi() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const folder = folderLumi();
    const jobs = JSON.parse(requestLumi('/pending').getContentText());
    const state = PropertiesService.getScriptProperties();
    for (const job of jobs.slice(0, 5)) {
      if (!pattern.test(job.name) || !/^[a-f0-9]{64}$/.test(job.sha) || !Number.isSafeInteger(job.expires)) throw Error('Invalid manifest');
      const matches = folder.getFilesByName(job.name);
      let file;
      if (matches.hasNext()) {
        file = matches.next();
        if (matches.hasNext()) throw Error('Duplicate backup');
      } else {
        const blob = requestLumi('/file/' + job.name).getBlob().setName(job.name);
        if (digestLumi(blob) !== job.sha) throw Error('Download checksum');
        file = folder.createFile(blob);
      }
      if (digestLumi(file.getBlob()) !== job.sha) throw Error('Drive checksum');
      state.setProperty(job.name, JSON.stringify({id:file.getId(),sha:job.sha,expires:job.expires}));
      requestLumi('/ack/' + job.name, job.sha);
    }
    // Only recycle verified files recorded by this project, never other Drive content.
    if (!jobs.length && new Date().getUTCHours() === 11) {
      const entries = state.getProperties();
      for (const name of Object.keys(entries).filter(n => pattern.test(n))) {
        const info = JSON.parse(entries[name]);
        if (!(info.expires < Date.now())) continue;
        const matches = folder.getFilesByName(name);
        if (matches.hasNext()) {
          const file = matches.next();
          if (file.getId() === info.id && digestLumi(file.getBlob()) === info.sha) file.setTrashed(true);
        }
        state.deleteProperty(name);
      }
    }
  } finally {
    lock.releaseLock();
  }
}
