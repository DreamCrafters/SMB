/**
 * Книги Excel для проверок чтения отчётов 1С: настоящие `.xlsx` без сжатия,
 * собранные вручную, чтобы разбор шёл целиком — от zip до остатков.
 */

/** Минимальная книга Excel без сжатия: разбор `.xlsx` проверяется целиком. */
export function buildStockReportWorkbookFile() {
  return buildStoredZipArchive([
    {
      name: "xl/workbook.xml",
      content:
        '<workbook><sheets><sheet name="Остатки" sheetId="1" r:id="rId1"/>' +
        "</sheets></workbook>",
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      content:
        '<Relationships><Relationship Id="rId1" ' +
        'Target="worksheets/sheet1.xml"/></Relationships>',
    },
    {
      name: "xl/worksheets/sheet1.xml",
      content:
        "<worksheet><sheetData>" +
        inlineRow(1, ["Сводный отчёт по материалам и готовой продукции"]) +
        inlineRow(2, ["Период: 23.08.2026 - 23.08.2026"]) +
        inlineRow(4, ["Счёт 43 (Готовая продукция)"]) +
        inlineRow(5, stockReportColumnCaptions) +
        inlineRow(6, [
          "43", "ШБ-15 кер", "594 262,58", "0", "0", "0", "594 262,58", "0",
        ]) +
        inlineRow(7, [
          "43", "ША-22 (вес 1,32)", "-2 045,53", "0", "0", "0", "-2 045,53", "0",
        ]) +
        inlineRow(9, ["Счёт 10.01 (Материалы)"]) +
        inlineRow(10, stockReportColumnCaptions) +
        inlineRow(11, [
          "10.01", "ГАС-порошок", "277 693,47", "0", "0", "0", "277 693,47", "0",
        ]) +
        "</sheetData></worksheet>",
    },
  ]);
}

/**
 * Лист, в котором шапки остатков нет вовсе: разбору не за что зацепиться,
 * поэтому файл принимается и сохраняется, но остатки из него не выходят.
 */
export function buildUnreadableWorkbookFile() {
  return buildStoredZipArchive([
    {
      name: "xl/workbook.xml",
      content:
        '<workbook><sheets><sheet name="Лист_1" sheetId="1" r:id="rId1"/>' +
        "</sheets></workbook>",
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      content:
        '<Relationships><Relationship Id="rId1" ' +
        'Target="worksheets/sheet1.xml"/></Relationships>',
    },
    {
      name: "xl/worksheets/sheet1.xml",
      content:
        "<worksheet><sheetData>" +
        inlineRow(1, ["Сводный отчёт по материалам и готовой продукции"]) +
        inlineRow(2, ["Период: 01.01.2020 - 09.09.2026"]) +
        inlineRow(4, ["Позиция", "Штук"]) +
        inlineRow(5, ["ША-8", "12"]) +
        "</sheetData></worksheet>",
    },
  ]);
}

/**
 * Структура сводного отчёта, на которую 1С перешла: шапка
 * «Счет / Склад / Номенклатура» в две строки, иерархия склад → номенклатура и
 * пара строк «БУ» (рубли) и «Кол» (количество) на позицию.
 */
export function buildUnknownStructureWorkbookFile() {
  return buildStoredZipArchive([
    {
      name: "xl/workbook.xml",
      content:
        '<workbook><sheets><sheet name="Лист_1" sheetId="1" r:id="rId1"/>' +
        "</sheets></workbook>",
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      content:
        '<Relationships><Relationship Id="rId1" ' +
        'Target="worksheets/sheet1.xml"/></Relationships>',
    },
    {
      name: "xl/worksheets/sheet1.xml",
      content:
        "<worksheet><sheetData>" +
        inlineRow(1, ["Сводный отчёт по материалам и готовой продукции"]) +
        inlineRow(2, ["Период: 01.01.2020 - 09.09.2026"]) +
        inlineRow(5, ["Счёт 43 (Готовая продукция)"]) +
        inlineRow(6, [
          "Счет / Склад / Номенклатура", "Показатели",
          "Сальдо на начало периода", "", "Обороты за период", "",
          "Сальдо на конец периода", "",
        ]) +
        inlineRow(7, [
          "", "", "Дебет", "Кредит", "Дебет", "Кредит", "Дебет", "Кредит",
        ]) +
        inlineRow(8, [
          "43", "БУ", "130 559 980,47", "0", "3 083 452 670,55",
          "3 078 532 357,52", "135 480 293,50", "0",
        ]) +
        inlineRow(9, ["", "Кол", "18 434,060", "0", "0", "0", "8 538,890", "0"]) +
        inlineRow(10, [
          "    Центральный Склад", "БУ", "0", "0", "0", "0", "1 257 929,75", "0",
        ]) +
        inlineRow(11, ["", "Кол", "0", "0", "0", "0", "69,890", "0"]) +
        inlineRow(12, [
          "        Шамот бокситовый 69", "БУ", "0", "0", "0", "0",
          "1 257 929,75", "0",
        ]) +
        inlineRow(13, ["", "Кол", "0", "0", "0", "0", "69,890", "0"]) +
        "</sheetData>" +
        '<mergeCells count="2">' +
        '<mergeCell ref="C6:D6"/><mergeCell ref="A6:A7"/>' +
        "</mergeCells></worksheet>",
    },
  ]);
}

const stockReportColumnCaptions = [
  "Счет",
  "Номенклатура",
  "Ост.Дебет нач.",
  "Ост.Кредит нач.",
  "Оборот Дебет",
  "Оборот Кредит",
  "Ост.Дебет кон.",
  "Ост.Кредит кон.",
];

function inlineRow(rowNumber: number, values: string[]) {
  const cells = values
    .map((value, index) =>
      `<c r="${String.fromCharCode(65 + index)}${rowNumber}" t="inlineStr">` +
      `<is><t>${escapeXml(value)}</t></is></c>`)
    .join("");

  return `<row r="${rowNumber}">${cells}</row>`;
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function buildStoredZipArchive(entries: { name: string; content: string }[]) {
  const locals: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const content = Buffer.from(entry.content, "utf8");
    const localHeader = Buffer.alloc(30);

    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt32LE(content.length, 18);
    localHeader.writeUInt32LE(content.length, 22);
    localHeader.writeUInt16LE(name.length, 26);
    locals.push(localHeader, name, content);

    const centralHeader = Buffer.alloc(46);

    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt32LE(content.length, 20);
    centralHeader.writeUInt32LE(content.length, 24);
    centralHeader.writeUInt16LE(name.length, 28);
    centralHeader.writeUInt32LE(offset, 42);
    directory.push(centralHeader, name);

    offset += localHeader.length + name.length + content.length;
  }

  const directoryBuffer = Buffer.concat(directory);
  const end = Buffer.alloc(22);

  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directoryBuffer.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...locals, directoryBuffer, end]);
}
