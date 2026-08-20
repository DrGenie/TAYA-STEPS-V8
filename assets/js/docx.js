/* ==========================================================================
   Minimal Word (.docx) writer.
   Builds a valid Office Open XML package in the browser with no dependencies.
   Produces A4 documents with a title block, styled headings, bulleted and
   numbered lists, bordered tables, callout panels and a page-numbered footer.
   ========================================================================== */
(function (global) {
  'use strict';

  /* ---------------- CRC32 ---------------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256), c, n, k;
    for (n = 0; n < 256; n++) {
      c = n;
      for (k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function utf8(str) {
    return new TextEncoder().encode(str);
  }

  /* ---------------- ZIP (stored, no compression) ---------------- */
  function zip(entries) {
    var chunks = [], central = [], offset = 0;

    function u16(v) { return [v & 0xFF, (v >>> 8) & 0xFF]; }
    function u32(v) { return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }

    entries.forEach(function (e) {
      var nameBytes = utf8(e.name);
      var dataBytes = utf8(e.data);
      var crc = crc32(dataBytes);
      var local = [].concat(
        u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
        u32(crc), u32(dataBytes.length), u32(dataBytes.length),
        u16(nameBytes.length), u16(0)
      );
      chunks.push(new Uint8Array(local), nameBytes, dataBytes);

      central.push([].concat(
        u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
        u32(crc), u32(dataBytes.length), u32(dataBytes.length),
        u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset)
      ));
      central.push(nameBytes);

      offset += local.length + nameBytes.length + dataBytes.length;
    });

    var centralBytes = [], centralSize = 0;
    central.forEach(function (part) {
      var arr = part instanceof Uint8Array ? part : new Uint8Array(part);
      centralBytes.push(arr);
      centralSize += arr.length;
    });

    var end = new Uint8Array([].concat(
      u32(0x06054b50), u16(0), u16(0),
      u16(entries.length), u16(entries.length),
      u32(centralSize), u32(offset), u16(0)
    ));

    return new Blob(chunks.concat(centralBytes, [end]), {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  /* ---------------- XML helpers ---------------- */
  function xe(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  /** Inline runs. Supports **bold** markers only, which keeps report copy readable in source. */
  function runs(text, opts) {
    opts = opts || {};
    var parts = String(text).split(/(\*\*[^*]+\*\*)/g).filter(function (s) { return s !== ''; });
    return parts.map(function (part) {
      var bold = opts.bold || false, body = part;
      if (/^\*\*[^*]+\*\*$/.test(part)) { bold = true; body = part.slice(2, -2); }
      var rPr = '<w:rPr>' +
        (bold ? '<w:b/>' : '') +
        (opts.italic ? '<w:i/>' : '') +
        (opts.color ? '<w:color w:val="' + opts.color + '"/>' : '') +
        (opts.size ? '<w:sz w:val="' + opts.size + '"/><w:szCs w:val="' + opts.size + '"/>' : '') +
        (opts.caps ? '<w:caps/>' : '') +
        (opts.spacing ? '<w:spacing w:val="' + opts.spacing + '"/>' : '') +
        '</w:rPr>';
      return '<w:r>' + rPr + '<w:t xml:space="preserve">' + xe(body) + '</w:t></w:r>';
    }).join('');
  }

  function para(text, opts) {
    opts = opts || {};
    var pPr = '<w:pPr>' +
      (opts.style ? '<w:pStyle w:val="' + opts.style + '"/>' : '') +
      (opts.numId ? '<w:numPr><w:ilvl w:val="' + (opts.ilvl || 0) + '"/><w:numId w:val="' + opts.numId + '"/></w:numPr>' : '') +
      (opts.align ? '<w:jc w:val="' + opts.align + '"/>' : '') +
      (opts.shade ? '<w:shd w:val="clear" w:color="auto" w:fill="' + opts.shade + '"/>' : '') +
      (opts.leftBorder ? '<w:pBdr><w:left w:val="single" w:sz="24" w:space="8" w:color="' + opts.leftBorder + '"/></w:pBdr>' : '') +
      (opts.topRule ? '<w:pBdr><w:top w:val="single" w:sz="12" w:space="4" w:color="' + opts.topRule + '"/></w:pBdr>' : '') +
      '<w:spacing' +
      ' w:before="' + (opts.before !== undefined ? opts.before : 0) + '"' +
      ' w:after="' + (opts.after !== undefined ? opts.after : 120) + '"' +
      ' w:line="' + (opts.line || 264) + '" w:lineRule="auto"/>' +
      (opts.indent ? '<w:ind w:left="' + opts.indent + '"/>' : '') +
      (opts.keepNext ? '<w:keepNext/>' : '') +
      '</w:pPr>';
    return '<w:p>' + pPr + runs(text, opts) + '</w:p>';
  }

  function cell(text, opts) {
    opts = opts || {};
    return '<w:tc><w:tcPr>' +
      '<w:tcW w:w="' + (opts.width || 0) + '" w:type="' + (opts.width ? 'dxa' : 'auto') + '"/>' +
      (opts.shade ? '<w:shd w:val="clear" w:color="auto" w:fill="' + opts.shade + '"/>' : '') +
      '<w:tcMar><w:top w:w="72" w:type="dxa"/><w:bottom w:w="72" w:type="dxa"/>' +
      '<w:left w:w="108" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tcMar>' +
      '<w:vAlign w:val="top"/></w:tcPr>' +
      para(text, {
        after: 0, line: 240,
        bold: opts.bold, color: opts.color, size: opts.size || 19,
        align: opts.align
      }) +
      '</w:tc>';
  }

  function table(block) {
    var widths = block.widths || null;
    var total = 9070;
    var cols = block.head ? block.head.length : (block.rows[0] || []).length;
    var w = widths || (function () {
      var each = Math.floor(total / cols), a = [];
      for (var i = 0; i < cols; i++) a.push(each);
      return a;
    })();

    var borders = '<w:tblBorders>' +
      '<w:top w:val="single" w:sz="6" w:color="C1C6C8"/>' +
      '<w:left w:val="none" w:sz="0" w:color="auto"/>' +
      '<w:bottom w:val="single" w:sz="6" w:color="C1C6C8"/>' +
      '<w:right w:val="none" w:sz="0" w:color="auto"/>' +
      '<w:insideH w:val="single" w:sz="4" w:color="D8DCDE"/>' +
      '<w:insideV w:val="none" w:sz="0" w:color="auto"/>' +
      '</w:tblBorders>';

    var xml = '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/>' +
      borders + '<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' +
      w.map(function (x) { return '<w:gridCol w:w="' + x + '"/>'; }).join('') + '</w:tblGrid>';

    if (block.head) {
      xml += '<w:tr><w:trPr><w:tblHeader/></w:trPr>' +
        block.head.map(function (h, i) {
          return cell(h, {
            width: w[i], shade: '002058', bold: true, color: 'FFFFFF', size: 18,
            align: (block.numeric && block.numeric.indexOf(i) >= 0) ? 'right' : null
          });
        }).join('') + '</w:tr>';
    }

    block.rows.forEach(function (row, ri) {
      var shade = (ri % 2 === 1) ? 'F4F6F7' : null;
      xml += '<w:tr>' + row.map(function (c, i) {
        var isLabel = i === 0 && block.labelColumn !== false;
        return cell(c, {
          width: w[i], shade: shade, bold: isLabel,
          align: (block.numeric && block.numeric.indexOf(i) >= 0) ? 'right' : null
        });
      }).join('') + '</w:tr>';
    });

    return xml + '</w:tbl>' + para('', { before: 0, after: 60, size: 8 });
  }

  /* ---------------- package parts ---------------- */
  var STYLES =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr>' +
    '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>' +
    '<w:sz w:val="21"/><w:szCs w:val="21"/><w:color w:val="1B242C"/>' +
    '</w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault>' +
    '</w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
    '<w:style w:type="paragraph" w:styleId="DocTitle"><w:name w:val="Document Title"/>' +
    '<w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="0" w:after="80" w:line="240" w:lineRule="auto"/></w:pPr>' +
    '<w:rPr><w:b/><w:sz w:val="44"/><w:szCs w:val="44"/><w:color w:val="041E42"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/>' +
    '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/>' +
    '<w:spacing w:before="320" w:after="120" w:line="240" w:lineRule="auto"/></w:pPr>' +
    '<w:rPr><w:b/><w:sz w:val="30"/><w:szCs w:val="30"/><w:color w:val="041E42"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/>' +
    '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/>' +
    '<w:spacing w:before="260" w:after="100" w:line="240" w:lineRule="auto"/></w:pPr>' +
    '<w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/><w:color w:val="002058"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/>' +
    '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/>' +
    '<w:spacing w:before="200" w:after="80" w:line="240" w:lineRule="auto"/></w:pPr>' +
    '<w:rPr><w:b/><w:sz w:val="21"/><w:szCs w:val="21"/><w:color w:val="006269"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/>' +
    '<w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="17"/><w:szCs w:val="17"/><w:color w:val="4A555E"/></w:rPr></w:style>' +
    '</w:styles>';

  var NUMBERING =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>' +
    '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\u2022"/>' +
    '<w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="360"/></w:pPr>' +
    '<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:hint="default"/></w:rPr></w:lvl>' +
    '<w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\u2013"/>' +
    '<w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl>' +
    '</w:abstractNum>' +
    '<w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>' +
    '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/>' +
    '<w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="360"/></w:pPr></w:lvl>' +
    '</w:abstractNum>' +
    '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>' +
    '<w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>' +
    '</w:numbering>';

  function footerXml(text) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="9070"/></w:tabs>' +
      '<w:pBdr><w:top w:val="single" w:sz="6" w:space="6" w:color="C1C6C8"/></w:pBdr>' +
      '<w:spacing w:before="0" w:after="0"/></w:pPr>' +
      '<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="4A555E"/></w:rPr>' +
      '<w:t xml:space="preserve">' + xe(text) + '</w:t></w:r>' +
      '<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="4A555E"/></w:rPr><w:tab/><w:t xml:space="preserve">Page </w:t></w:r>' +
      '<w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
      '<w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>' +
      '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' +
      '<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="4A555E"/></w:rPr><w:t>1</w:t></w:r>' +
      '<w:r><w:fldChar w:fldCharType="end"/></w:r>' +
      '<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="4A555E"/></w:rPr><w:t xml:space="preserve"> of </w:t></w:r>' +
      '<w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
      '<w:r><w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r>' +
      '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' +
      '<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="4A555E"/></w:rPr><w:t>1</w:t></w:r>' +
      '<w:r><w:fldChar w:fldCharType="end"/></w:r>' +
      '</w:p></w:ftr>';
  }

  /* ---------------- block rendering ---------------- */
  function renderBlocks(blocks) {
    var out = '';
    blocks.forEach(function (b) {
      if (!b) return;
      switch (b.type) {
        case 'h1': out += para(b.text, { style: 'Heading1' }); break;
        case 'h2': out += para(b.text, { style: 'Heading2' }); break;
        case 'h3': out += para(b.text, { style: 'Heading3' }); break;
        case 'p': out += para(b.text, { after: 140 }); break;
        case 'lead': out += para(b.text, { size: 24, color: '4A555E', after: 200, line: 288 }); break;
        case 'caption': out += para(b.text, { style: 'Caption', after: 180 }); break;
        case 'bullets':
          b.items.forEach(function (i) { out += para(i, { numId: 1, after: 60 }); });
          out += para('', { after: 80, size: 10 });
          break;
        case 'numbers':
          b.items.forEach(function (i) { out += para(i, { numId: 2, after: 60 }); });
          out += para('', { after: 80, size: 10 });
          break;
        case 'callout':
          if (b.title) out += para(b.title, { bold: true, shade: 'EAF5F5', leftBorder: '007680', after: 0, before: 120, indent: 120 });
          out += para(b.text, { shade: 'EAF5F5', leftBorder: '007680', after: 160, indent: 120 });
          break;
        case 'notice':
          if (b.title) out += para(b.title, { bold: true, shade: 'FFF6DE', leftBorder: 'B08A00', after: 0, before: 120, indent: 120 });
          out += para(b.text, { shade: 'FFF6DE', leftBorder: 'B08A00', after: 160, indent: 120 });
          break;
        case 'table': out += table(b); break;
        case 'rule': out += para('', { topRule: 'C1C6C8', after: 160, size: 10 }); break;
        case 'pagebreak': out += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'; break;
      }
    });
    return out;
  }

  function titleBlock(doc) {
    var out = '';
    if (doc.kicker) {
      out += para(doc.kicker, { bold: true, size: 17, color: '006269', caps: true, spacing: 20, after: 60 });
    }
    out += para(doc.title, { style: 'DocTitle' });
    if (doc.subtitle) out += para(doc.subtitle, { size: 24, color: '4A555E', after: 160, line: 276 });
    if (doc.meta && doc.meta.length) {
      out += table({
        head: null,
        labelColumn: true,
        widths: [2600, 6470],
        rows: doc.meta.map(function (m) { return [m.label, m.value]; })
      });
    }
    out += para('', { topRule: 'C1C6C8', before: 0, after: 60, size: 8 });
    return out;
  }

  /* ---------------- assemble ---------------- */
  function build(doc) {
    var body = titleBlock(doc) + renderBlocks(doc.blocks);

    var sectPr = '<w:sectPr>' +
      '<w:footerReference w:type="default" r:id="rId5"/>' +
      '<w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418" ' +
      'w:header="709" w:footer="567" w:gutter="0"/>' +
      '<w:cols w:space="708"/><w:docGrid w:linePitch="360"/></w:sectPr>';

    var document =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<w:body>' + body + sectPr + '</w:body></w:document>';

    var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var core =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
      'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + xe(doc.title) + '</dc:title>' +
      '<dc:subject>' + xe(doc.subtitle || '') + '</dc:subject>' +
      '<dc:creator>' + xe(doc.author || 'TAYA-STEPS') + '</dc:creator>' +
      '<cp:lastModifiedBy>' + xe(doc.author || 'TAYA-STEPS') + '</cp:lastModifiedBy>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified>' +
      '</cp:coreProperties>';

    var entries = [
      {
        name: '[Content_Types].xml', data:
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
          '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
          '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' +
          '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
          '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
          '</Types>'
      },
      {
        name: '_rels/.rels', data:
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
          '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
          '</Relationships>'
      },
      {
        name: 'word/_rels/document.xml.rels', data:
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
          '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>' +
          '<Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
          '</Relationships>'
      },
      { name: 'word/document.xml', data: document },
      { name: 'word/styles.xml', data: STYLES },
      { name: 'word/numbering.xml', data: NUMBERING },
      { name: 'word/footer1.xml', data: footerXml(doc.footer || doc.title) },
      { name: 'docProps/core.xml', data: core }
    ];

    return zip(entries);
  }

  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  global.DocxWriter = { build: build, download: download, zip: zip, crc32: crc32 };
})(window);
