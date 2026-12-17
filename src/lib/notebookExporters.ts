import type { NotebookPdfPack, NotebookPptDeck } from '../types/syllabus';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'syllabusai-export';
}

/* ---------- Minimal CRC32 + Uncompressed ZIP (STORE) Builder for Real .pptx ---------- */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBlob(entries: { path: string; content: string }[], mimeType: string): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.path);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [
    ...localParts.map((u) => new Uint8Array(u)),
    ...centralParts.map((u) => new Uint8Array(u)),
    new Uint8Array(eocd),
  ];

  return new Blob(blobParts, { type: mimeType });
}

export function downloadPptxDeck(deck: NotebookPptDeck): void {
  const slides = deck.slides;
  const slideCount = slides.length;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slides
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
  <Override PartName="/ppt/notesSlides/notesSlide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`
    )
    .join('\n  ')}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`;

  const presentationXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
    ${slides
      .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
      .join('\n    ')}
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`;

  const presentationRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${slides
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join('\n  ')}
  <Relationship Id="rId${slideCount + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
</Relationships>`;

  const themeXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="SyllabusAI">
  <a:themeElements>
    <a:clrScheme name="SyllabusAI">
      <a:dk1><a:srgbClr val="09090B"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="18181B"/></a:dk2>
      <a:lt2><a:srgbClr val="F4F4F5"/></a:lt2>
      <a:accent1><a:srgbClr val="6366F1"/></a:accent1>
      <a:accent2><a:srgbClr val="14B8A6"/></a:accent2>
      <a:accent3><a:srgbClr val="A855F7"/></a:accent3>
      <a:accent4><a:srgbClr val="38BDF8"/></a:accent4>
      <a:accent5><a:srgbClr val="F59E0B"/></a:accent5>
      <a:accent6><a:srgbClr val="EC4899"/></a:accent6>
      <a:hlink><a:srgbClr val="818CF8"/></a:hlink>
      <a:folHlink><a:srgbClr val="A78BFA"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="SyllabusAI">
      <a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="SyllabusAI">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`;

  const slideMasterXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="09090B"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="dk1" tx1="lt1" bg2="dk2" tx2="lt2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`;

  const slideMasterRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`;

  const slideLayoutXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`;

  const slideLayoutRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`;

  const entries: { path: string; content: string }[] = [
    { path: '[Content_Types].xml', content: contentTypes },
    { path: '_rels/.rels', content: rootRels },
    { path: 'ppt/presentation.xml', content: presentationXml },
    { path: 'ppt/_rels/presentation.xml.rels', content: presentationRels },
    { path: 'ppt/theme/theme1.xml', content: themeXml },
    { path: 'ppt/slideMasters/slideMaster1.xml', content: slideMasterXml },
    { path: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', content: slideMasterRels },
    { path: 'ppt/slideLayouts/slideLayout1.xml', content: slideLayoutXml },
    { path: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', content: slideLayoutRels },
  ];

  slides.forEach((slide, idx) => {
    const num = idx + 1;
    const bulletsXml = slide.bulletPoints
      .map(
        (b) => `<a:p>
            <a:pPr marL="285750" indent="-285750" spaceAfter="120000">
              <a:buChar char="•"/>
            </a:pPr>
            <a:r><a:rPr lang="en-US" sz="1800" dirty="0"><a:solidFill><a:srgbClr val="E4E4E7"/></a:solidFill></a:rPr><a:t>${escapeXml(b)}</a:t></a:r>
          </a:p>`
      )
      .join('\n          ');

    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="09090B"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Kicker"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="457200"/><a:ext cx="10820400" cy="400000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1300" b="1"><a:solidFill><a:srgbClr val="818CF8"/></a:solidFill></a:rPr><a:t>${escapeXml(slide.partLabel.toUpperCase())}  •  SLIDE ${num} OF ${slideCount}</a:t></a:r></a:p></p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Title"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="900000"/><a:ext cx="10820400" cy="900000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="3200" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>${escapeXml(slide.title)}</a:t></a:r></a:p></p:txBody>
      </p:sp>
      ${
        slide.subtitle
          ? `<p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="Subtitle"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="1750000"/><a:ext cx="10820400" cy="450000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1600"><a:solidFill><a:srgbClr val="A1A1AA"/></a:solidFill></a:rPr><a:t>${escapeXml(slide.subtitle)}</a:t></a:r></a:p></p:txBody>
      </p:sp>`
          : ''
      }
      <p:sp>
        <p:nvSpPr><p:cNvPr id="5" name="Bullets"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="2350000"/><a:ext cx="10820400" cy="3200000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>
          ${bulletsXml}
        </p:txBody>
      </p:sp>
      ${
        slide.highlightCallout
          ? `<p:sp>
        <p:nvSpPr><p:cNvPr id="6" name="Callout"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="5750000"/><a:ext cx="10820400" cy="650000"/></a:xfrm><a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="18181B"/></a:solidFill><a:ln w="12700"><a:solidFill><a:srgbClr val="4F46E5"/></a:solidFill></a:ln></p:spPr>
        <p:txBody><a:bodyPr anchor="ctr" lIns="180000" rIns="180000"/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1500" b="1"><a:solidFill><a:srgbClr val="5EEAD4"/></a:solidFill></a:rPr><a:t>${escapeXml(slide.highlightCallout)}</a:t></a:r></a:p></p:txBody>
      </p:sp>`
          : ''
      }
    </p:spTree>
  </p:cSld>
</p:sld>`;

    const slideRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${num}.xml"/>
</Relationships>`;

    const notesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree>
    <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
    <p:sp>
      <p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr/><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr>
      <p:spPr><a:xfrm><a:off x="685800" y="685800"/><a:ext cx="5486400" cy="7772400"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      <p:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1400"/><a:t>${escapeXml(slide.speakerNotes)}</a:t></a:r></a:p></p:txBody>
    </p:sp>
  </p:spTree></p:cSld>
</p:notes>`;

    const notesRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="../slides/slide${num}.xml"/>
</Relationships>`;

    entries.push(
      { path: `ppt/slides/slide${num}.xml`, content: slideXml },
      { path: `ppt/slides/_rels/slide${num}.xml.rels`, content: slideRels },
      { path: `ppt/notesSlides/notesSlide${num}.xml`, content: notesXml },
      { path: `ppt/notesSlides/_rels/notesSlide${num}.xml.rels`, content: notesRels }
    );
  });

  const blob = buildZipBlob(
    entries,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  );
  triggerDownload(blob, `${slugify(deck.title)}.pptx`);
}

export function downloadPptMarkdown(deck: NotebookPptDeck): void {
  const md = [
    `# ${deck.title}`,
    `_${deck.subtitle}_`,
    '',
    ...deck.slides.flatMap((s) => [
      `---`,
      `## Slide ${s.slideNumber}: ${s.title}`,
      s.subtitle ? `*${s.subtitle}*` : '',
      `**Section:** ${s.partLabel}`,
      '',
      ...s.bulletPoints.map((b) => `- ${b}`),
      s.highlightCallout ? `\n> **Key Highlight:** ${s.highlightCallout}` : '',
      `\n**Speaker Notes:** ${s.speakerNotes}`,
      '',
    ]),
  ]
    .filter((l) => l !== undefined)
    .join('\n');

  triggerDownload(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${slugify(deck.title)}-slides.md`);
}

export function downloadPdfPackMarkdown(pack: NotebookPdfPack): void {
  const md = [
    `# ${pack.title}`,
    `_${pack.subtitle}_`,
    '',
    `## Executive Overview`,
    pack.executiveOverview,
    '',
    ...pack.sections.flatMap((sec) => [
      `---`,
      `## ${sec.heading}`,
      sec.referenceCitation ? `> **Reference:** ${sec.referenceCitation}` : '',
      sec.coreNotesMarkdown,
      '',
      `### Key Formulas & Terms`,
      ...sec.keyFormulasAndTerms.map((f) => `- ${f}`),
      '',
      `### Worked Example`,
      sec.workedExampleMarkdown,
      '',
      `### Practice Exam Questions`,
      ...sec.examQuestions.map((q) => `- ${q}`),
      '',
    ]),
    `---`,
    `## Final Revision Checklist`,
    ...pack.revisionChecklist.map((c) => `- [ ] ${c}`),
  ]
    .filter((l) => l !== undefined)
    .join('\n');

  triggerDownload(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${slugify(pack.title)}.md`);
}

export function downloadPdfPackHtml(pack: NotebookPdfPack): void {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pack.title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #18181b; max-width: 820px; margin: 40px auto; padding: 0 24px; line-height: 1.65; }
    h1 { font-size: 28px; margin-bottom: 4px; }
    .subtitle { color: #52525b; font-size: 14px; margin-bottom: 24px; }
    .overview { background: #f4f4f5; border-left: 4px solid #4f46e5; padding: 14px 18px; border-radius: 8px; margin-bottom: 28px; }
    .section { border: 1px solid #e4e4e7; border-radius: 12px; padding: 20px; margin-bottom: 22px; page-break-inside: avoid; }
    h2 { font-size: 20px; margin-top: 0; color: #111827; border-bottom: 1px solid #e4e4e7; padding-bottom: 8px; }
    h3 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #4f46e5; margin-top: 16px; }
    ul { padding-left: 20px; }
    .cite { font-size: 12px; color: #0f766e; font-weight: 600; margin-bottom: 8px; }
    @media print { body { margin: 16px auto; } }
  </style>
</head>
<body>
  <h1>${escapeHtml(pack.title)}</h1>
  <p class="subtitle">${escapeHtml(pack.subtitle)}</p>
  <div class="overview"><strong>Executive Overview:</strong><br/>${escapeHtml(pack.executiveOverview)}</div>
  ${pack.sections
    .map(
      (s) => `<div class="section">
    <h2>${escapeHtml(s.heading)}</h2>
    ${s.referenceCitation ? `<div class="cite">${escapeHtml(s.referenceCitation)}</div>` : ''}
    <p>${escapeHtml(s.coreNotesMarkdown).replace(/\n/g, '<br/>')}</p>
    <h3>Key Formulas &amp; Terms</h3>
    <ul>${s.keyFormulasAndTerms.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
    <h3>Worked Example</h3>
    <p>${escapeHtml(s.workedExampleMarkdown).replace(/\n/g, '<br/>')}</p>
    <h3>Important Exam Questions</h3>
    <ul>${s.examQuestions.map((q) => `<li>${escapeHtml(q)}</li>`).join('')}</ul>
  </div>`
    )
    .join('')}
  <div class="section">
    <h2>Final Revision Checklist</h2>
    <ul>${pack.revisionChecklist.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>
  </div>
</body>
</html>`;

  triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), `${slugify(pack.title)}.html`);
}
