'use strict';

let zetajs, css, context, desktop, xModel;
let beanHidden, beanOverwrite;

const PDF_FILTERS = {
  doc: 'writer_pdf_Export',
  docx: 'writer_pdf_Export',
  odt: 'writer_pdf_Export',
  ppt: 'impress_pdf_Export',
  pptx: 'impress_pdf_Export',
  odp: 'impress_pdf_Export',
  xls: 'calc_pdf_Export',
  xlsx: 'calc_pdf_Export',
  ods: 'calc_pdf_Export'
};

function init() {
  context = zetajs.getUnoComponentContext();
  desktop = css.frame.Desktop.create(context);
  beanHidden = new css.beans.PropertyValue({ Name: 'Hidden', Value: true });
  beanOverwrite = new css.beans.PropertyValue({ Name: 'Overwrite', Value: true });

  zetajs.mainPort.onmessage = function(event) {
    switch (event.data.cmd) {
      case 'convert':
        convert(event.data);
        break;
      default:
        throw new Error(`Unknown command: ${event.data.cmd}`);
    }
  };

  zetajs.mainPort.postMessage({ cmd: 'thr_running' });
}

function closeCurrentModel() {
  if (!xModel) {
    return;
  }

  try {
    const closeable = xModel.queryInterface(zetajs.type.interface(css.util.XCloseable));
    if (closeable) {
      closeable.close(false);
    }
  } catch (error) {}
}

function getPdfFilterName(sourceName) {
  const extension = (sourceName.split('.').pop() || '').toLowerCase();
  return PDF_FILTERS[extension] || 'writer_pdf_Export';
}

function convert(task) {
  try {
    closeCurrentModel();

    const pdfExport = new css.beans.PropertyValue({
      Name: 'FilterName',
      Value: getPdfFilterName(task.sourceName || task.from)
    });

    xModel = desktop.loadComponentFromURL(`file://${task.from}`, '_blank', 0, [beanHidden]);
    xModel.storeToURL(`file://${task.to}`, [beanOverwrite, pdfExport]);
    zetajs.mainPort.postMessage({
      cmd: 'converted',
      from: task.from,
      to: task.to,
      inputBytes: task.inputBytes
    });
  } catch (error) {
    let message = error && error.message ? error.message : String(error);
    try {
      const exception = zetajs.catchUnoException(error);
      message = exception && exception.Message ? exception.Message : message;
    } catch (catchError) {}
    zetajs.mainPort.postMessage({ cmd: 'convert_error', message });
  }
}

Module.zetajs.then(function(instance) {
  zetajs = instance;
  css = zetajs.uno.com.sun.star;
  init();
});
