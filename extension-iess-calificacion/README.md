# Extensión Chrome (MV3): Calificación de Atención Médica IESS

Esta extensión trabaja con tu página web para:
1. Abrir en una ventana emergente pequeña el formulario público de calificación del IESS.
2. Prellenar únicamente la **cédula** (`formConsulta:cedula_text`) y la **contingencia** (`formConsulta:contingencia_select` usando `selectValue` en el mundo `MAIN`). No modifica la fecha.
3. Dejar que **tú** completes ALTCHA y **tú** presiones **Aceptar** (la extensión nunca marca, resuelve ni simula la verificación, ni hace clic en Aceptar).
4. Generar el PDF en tamaño **A4 con fondos** usando `chrome.debugger` y `Page.printToPDF`.
5. Devolver el PDF a tu página con el nombre `calificacion_[cedula]_[fecha].pdf` y cerrar la ventana.

> **Estado actual (v0.2.3):** configurada para `http://127.0.0.1:8765/` y `https://jhojann2002-design.github.io/Fichas-EPI/`, llena fecha + contingencia + cédula (sin dejar el foco atrapado en la cédula), muestra una flecha guía hacia **Aceptar**, elimina el fondo gris al imprimir y ajusta automáticamente la escala para guardar **todo en 1 sola hoja A4** (incluso certificados largos de dependientes).

---

## Privacidad y permisos mínimos

- Solo solicita los permisos `debugger` y `scripting`, y acceso únicamente a `https://app.iess.gob.ec/gestion-calificacion-derecho-web/*` más tu propia URL.
- **No** pide `storage`, `downloads`, `cookies`, `tabs` ni `<all_urls>`.
- **No** guarda cédulas ni PDFs en el almacenamiento de la extensión (la sesión existe solo en memoria RAM mientras la ventana está abierta y se borra al terminar o cerrarse).
- **No** envía datos a servidores externos ni escribe datos personales en la consola.

---

## 1. URLs configuradas

Ya están autorizadas en [config.js](config.js) y [manifest.json](manifest.json):
- Local: `http://127.0.0.1:8765/`
- Producción: `https://jhojann2002-design.github.io/Fichas-EPI/`

Si en el futuro agregas otro dominio o Google Apps Script, actualízalo en esos dos archivos.

---

## 2. Cómo instalarla en Google Chrome

1. Descomprime el archivo y guarda la carpeta en un lugar seguro (por ejemplo en **Documentos**, no en Descargas, para evitar borrarla por error).
2. Abre Chrome y entra en `chrome://extensions/`.
3. Activa **Modo de desarrollador** (interruptor arriba a la derecha).
4. Pulsa **Cargar extensión sin empaquetar** (arriba a la izquierda).
5. Selecciona esta carpeta: `extension-iess-calificacion`.
6. Si luego editas `config.js` o `manifest.json`, vuelve a `chrome://extensions/` y pulsa el botón de **recargar** en la tarjeta de la extensión (y recarga tu página web).

---

## 3. Cómo conectar tu página web

Envía el comando `IESS_CERT_START` y escucha las respuestas `IESS_CERT_PDF`, `IESS_CERT_STATUS` e `IESS_CERT_ERROR`:

```js
// Valores válidos de contingencia:
// '14' = Enfermedad (por defecto)
// '15' = Emergencia
// '2'  = Maternidad
function solicitarCertificadoIess(cedula, contingencia = '14') {
  window.postMessage(
    {
      source: 'IESS_CERT_PAGE',
      type: 'IESS_CERT_START',
      cedula: String(cedula || '').trim(),
      contingencia: String(contingencia || '14')
    },
    window.location.origin
  );
}

window.addEventListener('message', (event) => {
  if (event.source !== window || event.origin !== window.location.origin) return;
  const msg = event.data;
  if (!msg || msg.source !== 'IESS_CERT_EXT') return;

  if (msg.type === 'IESS_CERT_PDF' && msg.ok) {
    // Convierte el base64 en File/Blob listo para usar o subir
    const bin = atob(msg.pdfBase64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const pdfFile = new File([bytes], msg.filename, { type: msg.mimeType || 'application/pdf' });
    console.log('PDF recibido:', pdfFile.name, pdfFile.size, 'bytes');
    // Aquí puedes pasarlo a tu función existente (ej. manejarSubidaCalificacionIess(pdfFile))
  } else if (msg.type === 'IESS_CERT_ERROR') {
    // Códigos posibles: CEDULA_INVALIDA, CONTINGENCIA_INVALIDA,
    // VENTANA_CERRADA, PORTAL_NO_CARGO, ERROR_LLENADO,
    // FORMULARIO_VACIO, ERROR_EN_PORTAL, ERROR_PDF, SESION_EN_CURSO
    alert(msg.message);
  } else if (msg.type === 'IESS_CERT_STATUS') {
    console.log(msg.status, msg.message);
  }
});
```

---

## 4. Cómo probarla

1. Configura tu URL real (Caso A o Caso B) y recarga la extensión.
2. **Prueba de error de cédula:** envía una cédula de 9 dígitos o con letras. Tu página debe recibir `CEDULA_INVALIDA` sin abrir ninguna ventana.
3. **Prueba normal:** escribe una cédula válida de 10 dígitos, elige contingencia (por defecto `14` Enfermedad) y pulsa tu botón "Certificado".
   - Se abre la ventana pequeña del IESS.
   - Se llenan `formConsulta:cedula_text` y `formConsulta:contingencia_select`. La fecha queda intacta.
   - **Tú** marcas ALTCHA y **tú** haces clic en **Aceptar**.
4. **Prueba de respaldo antes de consultar:** con el formulario aún vacío, si pulsas **Guardar certificado**, debe bloquearse y mostrar el aviso (`FORMULARIO_VACIO`).
5. **Prueba de generación de PDF:** una vez aparezca la calificación, pulsa el botón flotante **Guardar certificado**.
   - Verás brevemente la barra de Chrome indicando que la extensión está depurando la pestaña (es normal al usar `chrome.debugger` con `Page.printToPDF`).
   - El botón flotante se oculta para no salir en el PDF.
   - Se entrega `calificacion_[cedula]_[YYYY-MM-DD].pdf` a tu página y la ventana se cierra sola.
6. **Prueba de cierre anticipado:** inicia de nuevo y cierra la ventana manualmente antes de guardar. Tu página debe recibir `VENTANA_CERRADA`.
7. **Prueba de fallo de red:** desconecta internet (o bloquea temporalmente el dominio) e inicia de nuevo. Tu página debe recibir `PORTAL_NO_CARGO`.

---

## 5. Detección automática configurada

Verificada con las capturas reales del portal (`CON COBERTURA IESS` y `SIN COBERTURA IESS`):
- Contenedor de resultado: `#formConsulta:otpInformacionCalificacion` (con campos `input[readonly]` cargados y sin `formConsulta:cedula_text` visible).
- Contenedor de errores/avisos PrimeFaces: `#formConsulta:generalMessages_container` (clases `.ui-growl-image-error`, `.ui-growl-image-warn`, `.ui-growl-image-fatal`) y mensajes inline `.ui-messages-error` / `.ui-message-error`.
- No depende de IDs autogenerados `j_idt*`.
- El botón flotante **"Guardar certificado"** sigue disponible como respaldo manual.
