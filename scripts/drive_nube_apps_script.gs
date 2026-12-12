/**
 * Google Apps Script — "Mi Nube" para Fichas EPI (Google Drive 5TB)
 *
 * CÓMO PUBLICAR (1 sola vez):
 * 1. Abre https://script.google.com con tu cuenta de Google (5TB).
 * 2. Crea un "Nuevo proyecto", pega todo este código y guarda.
 * 3. Haz clic en "Implementar" -> "Nueva implementación".
 * 4. Tipo: "Aplicación web".
 * 5. Ejecutar como: "Yo" (tu cuenta).
 * 6. Quién tiene acceso: "Cualquier usuario".
 * 7. Autoriza los permisos de Google Drive y copia la URL (/exec).
 */

var ROOT_FOLDER_ID = '1JS_nlUdkhuszY_VUgQ576WEEur4793Pr';
var ROOT_FOLDER_NAME = 'Fichas-EPI-Nube';
var MAX_BYTES = 26 * 1024 * 1024; // ~26 MB por archivo

function doGet(e) {
  return handleRequest({
    action: (e && e.parameter && e.parameter.action) || 'ping',
    cedula: (e && e.parameter && e.parameter.cedula) || ''
  });
}

function doPost(e) {
  var body = {};
  try {
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: 'JSON inválido: ' + err.message });
  }
  return handleRequest(body);
}

function handleRequest(req) {
  try {
    var action = String(req.action || '').trim();
    if (action === 'ping') {
      return jsonResponse({ ok: true, service: 'Fichas-EPI-Nube' });
    }

    var cedula = sanitizeCedula(req.cedula);
    if (!cedula) {
      return jsonResponse({ ok: false, error: 'Cédula de sesión requerida.' });
    }

    var folder = getOrCreateUserFolder(cedula);

    if (action === 'list') {
      var files = [];
      var it = folder.getFiles();
      while (it.hasNext()) {
        var f = it.next();
        if (f.isTrashed()) continue;
        files.push({
          id: f.getId(),
          name: f.getName(),
          mimeType: f.getMimeType(),
          size: f.getSize(),
          updatedAt: f.getLastUpdated().toISOString(),
          viewUrl: 'https://drive.google.com/file/d/' + f.getId() + '/preview',
          downloadUrl: 'https://drive.google.com/uc?export=download&id=' + f.getId()
        });
      }
      files.sort(function (a, b) {
        return a.updatedAt < b.updatedAt ? 1 : -1;
      });
      return jsonResponse({ ok: true, files: files });
    }

    if (action === 'upload') {
      var fileName = sanitizeFileName(req.fileName || 'archivo');
      var mimeType = String(req.mimeType || 'application/octet-stream');
      var b64 = String(req.base64 || '');
      if (!b64) return jsonResponse({ ok: false, error: 'Archivo vacío.' });

      var bytes = Utilities.base64Decode(b64);
      if (bytes.length > MAX_BYTES) {
        return jsonResponse({ ok: false, error: 'El archivo supera el límite de 25 MB.' });
      }

      var blob = Utilities.newBlob(bytes, mimeType, fileName);
      var created = folder.createFile(blob);
      try {
        created.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (permErr) {
        // Si el dominio restringe compartir público, igual queda en Drive del propietario
      }

      return jsonResponse({
        ok: true,
        file: {
          id: created.getId(),
          name: created.getName(),
          mimeType: created.getMimeType(),
          size: created.getSize(),
          updatedAt: created.getLastUpdated().toISOString(),
          viewUrl: 'https://drive.google.com/file/d/' + created.getId() + '/preview',
          downloadUrl: 'https://drive.google.com/uc?export=download&id=' + created.getId()
        }
      });
    }

    if (action === 'get') {
      var fileId = String(req.fileId || '').trim();
      if (!fileId) return jsonResponse({ ok: false, error: 'fileId requerido.' });
      var file = DriveApp.getFileById(fileId);
      if (!fileBelongsToFolder(file, folder)) {
        return jsonResponse({ ok: false, error: 'Acceso denegado a este archivo.' });
      }
      if (file.getSize() > MAX_BYTES) {
        return jsonResponse({ ok: false, error: 'Archivo demasiado grande para vista directa; use Descargar.' });
      }
      var blobData = file.getBlob();
      return jsonResponse({
        ok: true,
        name: file.getName(),
        mimeType: file.getMimeType(),
        base64: Utilities.base64Encode(blobData.getBytes())
      });
    }

    if (action === 'delete') {
      var delId = String(req.fileId || '').trim();
      if (!delId) return jsonResponse({ ok: false, error: 'fileId requerido.' });
      var target = DriveApp.getFileById(delId);
      if (!fileBelongsToFolder(target, folder)) {
        return jsonResponse({ ok: false, error: 'Acceso denegado a este archivo.' });
      }
      target.setTrashed(true);
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ ok: false, error: 'Acción no soportada: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function getOrCreateUserFolder(cedula) {
  var cache = CacheService.getScriptCache();
  var cacheKey = 'folder_' + cedula;
  var cachedId = cache.get(cacheKey);
  if (cachedId) {
    try {
      return DriveApp.getFolderById(cachedId);
    } catch (e) {
      cache.remove(cacheKey);
    }
  }

  var root = null;
  if (ROOT_FOLDER_ID) {
    try {
      root = DriveApp.getFolderById(ROOT_FOLDER_ID);
    } catch (e) {
      root = null;
    }
  }
  if (!root) {
    var rootIt = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
    root = rootIt.hasNext() ? rootIt.next() : DriveApp.createFolder(ROOT_FOLDER_NAME);
  }

  var subIt = root.getFoldersByName(cedula);
  var sub = subIt.hasNext() ? subIt.next() : root.createFolder(cedula);
  cache.put(cacheKey, sub.getId(), 21600);
  return sub;
}

function fileBelongsToFolder(file, folder) {
  var folderId = folder.getId();
  var parents = file.getParents();
  while (parents.hasNext()) {
    if (parents.next().getId() === folderId) return true;
  }
  return false;
}

function sanitizeCedula(val) {
  return String(val || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
}

function sanitizeFileName(name) {
  return String(name || 'archivo').replace(/[\\/:*?"<>|]/g, '_').slice(0, 140);
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
