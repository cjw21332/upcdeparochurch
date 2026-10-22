import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import { createExportFile, exportRows, exportHeaders } from '../src/utils/exportSubmissions.ts';

const record = (surname, firstName, extra = {}) => ({
  surname, firstName, name: `${surname}, ${firstName}`, phone: '09123456789',
  email: 'sample@example.com', address: 'A long address, with commas and "quotes"',
  birthdate: '01/02/1990', attendeesStatus: 'Regular Attender', department: 'ymd',
  infoRequested: ['Volunteer'], prayerRequest: '=1+1', dateOfSubmission: '11/30/2025',
  ...extra
});
const records = [record('Zulu', 'Ana'), record(' Acebuche ', 'Zoe'), record('acebuche', 'Ana')];

test('exports sort surname then first name without mutating records', () => {
  const rows = exportRows(records);
  assert.deepEqual(rows.map(row => row[0]), ['acebuche, Ana', 'Acebuche , Zoe', 'Zulu, Ana']);
  assert.equal(records[0].surname, 'Zulu');
  assert.equal(rows[0][7], 'Youth Ministries Department (YMD)');
  assert.equal(rows[0].length, exportHeaders.length);
});

test('Excel is a real formatted table, preserves text and exports beyond one page', async () => {
  const data = Array.from({ length: 37 }, (_, i) => record('Surname', `Person ${String(36 - i).padStart(2, '0')}`));
  const blob = await createExportFile(data, 'xlsx');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await blob.arrayBuffer());
  const sheet = workbook.getWorksheet('Submissions');
  assert.equal(sheet.rowCount, 38);
  assert.deepEqual(sheet.getRow(1).values.slice(1), exportHeaders);
  assert.equal(sheet.getCell('A2').value, 'Surname, Person 00');
  assert.equal(sheet.getCell('A38').value, 'Surname, Person 36');
  assert.equal(sheet.getCell('B2').value, '09123456789');
  assert.equal(sheet.getCell('J2').value, '=1+1');
  assert.equal(sheet.getCell('J2').type, ExcelJS.ValueType.String);
  assert.equal(sheet.views[0].ySplit, 1);
  assert.equal(sheet.getTable('Submissions').table.tableRef, 'A1:L38');
  assert.equal(sheet.getTable('Submissions').table.columns[0].filterButton, true);
});

test('PDF has repeated headers and includes every record over multiple pages', async () => {
  const data = Array.from({ length: 80 }, (_, i) => record('Surname', `Person ${String(i).padStart(3, '0')}`,
    { prayerRequest: 'Long request with several sentences. '.repeat(6) }));
  const blob = await createExportFile(data, 'pdf');
  const pdf = new TextDecoder().decode(await blob.arrayBuffer());
  assert.ok(pdf.startsWith('%PDF-'));
  assert.match(pdf, /Surname, Person 000/);
  assert.match(pdf, /Surname, Person 079/);
  assert.ok((pdf.match(/UPC Deparo Church - Submissions/g) || []).length > 1);
  assert.ok((pdf.match(/\(Phone\)/g) || []).length > 1);
});
