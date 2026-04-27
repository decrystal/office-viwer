(function(global) {
  'use strict';

  const defaultFontMap = [
    ['MiSans', 'Microsoft YaHei'],
    ['Source Han Sans SC', 'Noto Sans SC'],
    ['Source Han Sans CN', 'Noto Sans SC'],
    ['\u601d\u6e90\u9ed1\u4f53 CN Bold', 'Noto Sans SC'],
    ['\u601d\u6e90\u9ed1\u4f53 CN Regular', 'Noto Sans SC'],
    ['\u601d\u6e90\u9ed1\u4f53 CN', 'Noto Sans SC'],
    ['\u601d\u6e90\u9ed1\u4f53', 'Noto Sans SC'],
    ['\u5fae\u8f6f\u96c5\u9ed1', 'Microsoft YaHei'],
    ['\u7b49\u7ebf Light', 'Microsoft YaHei'],
    ['\u7b49\u7ebf', 'Microsoft YaHei'],
    ['\u9ed1\u4f53', 'Microsoft YaHei'],
    ['\u534e\u6587\u6977\u4f53', 'KaiTi'],
    ['\u6977\u4f53', 'KaiTi'],
    ['\u65b9\u6b63\u5c0f\u6807\u5b8b\u7b80\u4f53', 'FangSong'],
    ['\u4eff\u5b8b', 'FangSong'],
    ['\u5b8b\u4f53', 'SimSun']
  ];

  function isPptxFile(fileName) {
    return /\.pptx$/i.test(fileName || '');
  }

  function replaceAll(text, from, to) {
    return text.split(from).join(to);
  }

  function normalizeXmlFontNames(xmlText, fontMap) {
    let next = xmlText;
    for (const [from, to] of fontMap) {
      next = replaceAll(next, from, to);
    }
    return next;
  }

  async function normalizePptxFile(file, options) {
    const settings = options || {};
    const JSZip = settings.JSZip || global.JSZip;
    const fontMap = settings.fontMap || defaultFontMap;
    const onStatus = settings.onStatus || function() {};

    if (!file || !isPptxFile(file.name) || !JSZip) {
      return file;
    }

    onStatus('Preparing document...', 'Normalizing PPTX font names for web preview...');
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const xmlEntries = Object.keys(zip.files).filter((name) => name.endsWith('.xml'));
    let changedEntries = 0;

    await Promise.all(xmlEntries.map(async (entryName) => {
      const entry = zip.files[entryName];
      if (!entry || entry.dir) {
        return;
      }

      const xmlText = await entry.async('string');
      const normalized = normalizeXmlFontNames(xmlText, fontMap);
      if (normalized !== xmlText) {
        zip.file(entryName, normalized);
        changedEntries += 1;
      }
    }));

    if (changedEntries === 0) {
      return file;
    }

    const normalizedBytes = await zip.generateAsync({ type: 'uint8array' });
    return new File([normalizedBytes], file.name, {
      type: file.type || 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    });
  }

  global.OfficePreviewFontNormalizer = {
    defaultFontMap,
    isPptxFile,
    normalizePptxFile,
    normalizeXmlFontNames
  };
})(window);
